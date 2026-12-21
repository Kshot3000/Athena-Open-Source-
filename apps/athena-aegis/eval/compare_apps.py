"""Generate matched tasks and score real application transcripts on one platform."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import random
from statistics import median

PRODUCTS = {"Athena Aegis", "LM Studio Bionic", "Hermes"}

def cases(seed):
    rng = random.Random(seed)
    for trial in range(5):
        a,b,c,d = rng.sample(range(10,100),4)
        yield f"inventory-{trial}", [f"We received {a} bolts, used {b} of the {a+c} already in stock, then returned {d} to the supplier. Count the incoming shipment as additional stock. Return JSON with only the key remaining."], {"remaining":2*a+c-b-d}
        key=f"R-{a}{d}"
        yield f"recall-{trial}", [f"Remember the job code {key} and the quantity {b}. Acknowledge briefly.",f"The quantity has increased by {c}. What are the current job code and quantity? Return JSON with only code and quantity."], {"code":key,"quantity":b+c}
        yield f"extract-{trial}", [f"Tickets A and B cost {a} and {b}. C costs {c} and was cancelled. D costs {d}. Return JSON with only the total and the sorted IDs of active tickets."], {"total":a+b+d,"ids":["A","B","D"]}
        yield f"review-{trial}", [f"Our warehouse approval limit is {a+b}. Request A is {a}; B is {a+b+1}; C is {a+b}. Only requests strictly above the limit require review. Return JSON with only review, an array of the matching IDs."], {"review":["B"]}

def suite(seed):
    return [{"id":i,"turns":turns} for i,turns,_ in cases(seed)]

def score(seed, runs):
    tasks=dict((i,expected) for i,_,expected in cases(seed))
    fingerprint = hashlib.sha256(json.dumps(suite(seed),sort_keys=True).encode()).hexdigest()
    products = {r["product"] for r in runs}
    if len(products) != len(runs) or not {"Athena Aegis", "LM Studio Bionic"} <= products <= PRODUCTS:
        raise ValueError("Supply Athena Aegis and LM Studio Bionic runs. Hermes is optional.")
    fields=("platform","hardware","suite_sha256","model_sha256","context_tokens","tool_policy")
    for field in fields:
        if any(not r.get(field) for r in runs) or len({r[field] for r in runs})!=1:
            raise ValueError("Unmatched run configuration: "+field)
    if runs[0]["suite_sha256"]!=fingerprint:
        raise ValueError("Wrong task suite")
    rows={}
    for run in runs:
        if not str(run.get("version","")).strip(): raise ValueError("Missing application version")
        responses=run["responses"]
        if len(responses)!=len(tasks) or {r["id"] for r in responses}!=tasks.keys():
            raise ValueError("Incomplete or duplicated task IDs")
        correct=0; times=[]
        for entry in responses:
            duration=entry["elapsed_ms"]
            if type(duration) not in (float,int) or not math.isfinite(duration) or duration<=0: raise ValueError("Invalid duration")
            times.append(duration)
            try: answer=json.loads(entry["text"])
            except json.JSONDecodeError: continue
            if json.dumps(answer,sort_keys=True)==json.dumps(tasks[entry["id"]],sort_keys=True): correct+=1
        rows[run["product"]]={"correct":correct,"attempted":len(tasks),"median_ms":median(times),"version":run["version"]}
    return rows

if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--seed",type=int,required=True)
    cli.add_argument("runs",nargs="*",type=Path)
    args=cli.parse_args()
    if args.runs:
        result=score(args.seed,[json.loads(p.read_text()) for p in args.runs])
    else:
        tasks=suite(args.seed)
        result={"suite_sha256":hashlib.sha256(json.dumps(tasks,sort_keys=True).encode()).hexdigest(),"tasks":tasks}
    print(json.dumps(result,indent=2))
