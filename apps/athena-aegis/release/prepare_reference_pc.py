"""Prepare the exact RTX 3090 reference bundle from verified local downloads.

KOKORO-BOTH-APPS-1 (Kyle, 2026-12-12): --voice is required. The five
pinned Kokoro files are verified by prepare_windows.check_voice_dir,
staged into the app resources by stage_windows, copied into the
reference bundle and written into inventory.json as voice/kokoro/*
at their pinned digests, so build_pc_installer.py (which refuses an
inventory without them) can ship her voice."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import tempfile
from zipfile import BadZipFile, ZipFile

from prepare_windows import APP, check_voice_dir, stage_windows
from hearing_files import HEARING_PREFIX, check_hearing_dir
from meaning_files import MEANING_PREFIX, check_meaning_dir

MODEL_HASH="00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4"
RUNTIME_HASH="9ce11d38104c119d039120c219ad521be765e681ac19145e39bd45fe08ead816"
CUDA_HASH="8c79a9b226de4b3cacfd1f83d24f962d0773be79f1e7b75c6af4ded7e32ae1d6"

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()

def extract_reviewed(archive, expected, root, inventory):
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream,"sha256").hexdigest()!=expected:
            raise ValueError(f"Selected archive has an unexpected digest: {archive.name}")
        stream.seek(0)
        with ZipFile(stream) as package:
            for member in package.infolist():
                name=PurePosixPath(member.filename).name
                if member.is_dir() or not (name.lower().endswith(".dll") or name.lower()=="llama-server.exe"):
                    continue
                target=root/name
                if target.exists():
                    with package.open(member) as src:
                        if hashlib.file_digest(src,"sha256").hexdigest()!=digest(target):
                            raise ValueError(f"Conflicting runtime dependency: {name}")
                    continue
                with package.open(member) as src,target.open("xb") as dst:
                    shutil.copyfileobj(src,dst)
                if name.lower()!="llama-server.exe":
                    inventory.append({"source":name,"destination":"runtime/"+name,"sha256":digest(target)})

def prepare(model, runtime, cuda, notices, voice, reviewed, hearing=None, meaning=None):
    if not reviewed:
        raise ValueError("Supply reviewed redistribution notices and confirm the selected licenses")
    parent=APP/"release/private"
    parent.mkdir(parents=True,exist_ok=True)
    directory=parent/"reference-pc"
    if directory.exists():
        raise ValueError("Reference inventory already exists. Select or archive your previous build first.")
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        staged=Path(tmp)/"reference-pc"
        staged.mkdir()
        files=[]
        extract_reviewed(runtime,RUNTIME_HASH,staged,files)
        extract_reviewed(cuda,CUDA_HASH,staged,files)
        for index,notice in enumerate(notices):
            if not notice.is_file() or not notice.stat().st_size: raise ValueError("Missing redistribution notice")
            name=f"{index}-{notice.name}"
            shutil.copyfile(notice,staged/name)
            files.append({"source":name,"destination":"notices/"+name,"sha256":digest(staged/name)})
        server=staged/"llama-server.exe"
        voice_files=check_voice_dir(voice)
        hearing_files=check_hearing_dir(hearing) if hearing else {}
        meaning_files=check_meaning_dir(meaning) if meaning else {}
        stage_windows(model,server,MODEL_HASH,digest(server),True,voice=voice,hearing=hearing,meaning=meaning)
        packed={"voice/kokoro/"+name:src for name,src in voice_files.items()}
        packed.update({HEARING_PREFIX+name:src for name,src in hearing_files.items()})
        packed.update({MEANING_PREFIX+name:src for name,src in meaning_files.items()})
        for name,src in packed.items():
            target=staged/name
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(src,target)
            if digest(target)!=digest(src):
                raise ValueError(f"Staged voice file changed during copying: {name}")
            files.append({"source":name,"destination":name,"sha256":digest(target)})
        (staged/"inventory.json").write_text(json.dumps({"files":files},indent=2)+"\n",encoding="utf-8")
        staged.rename(directory)
    return directory/"inventory.json"

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    for arg in ("model","runtime","cuda","voice"):
        parser.add_argument("--"+arg,type=Path,required=True,
                            help="Directory holding the five pinned Kokoro voice files (kokoro-multi-lang-v1_0); required" if arg=="voice" else None)
    parser.add_argument("--hearing",type=Path,help="Directory holding the pinned speech recognition files; optional")
    parser.add_argument("--meaning",type=Path,help="Directory holding the pinned recall by meaning files; optional")
    parser.add_argument("--notice",type=Path,action="append",required=True)
    parser.add_argument("--license-reviewed",action="store_true")
    args=parser.parse_args(argv)
    try:
        result=prepare(args.model,args.runtime,args.cuda,args.notice,args.voice,args.license_reviewed,args.hearing,args.meaning)
    except (ValueError,OSError,EOFError,RuntimeError,BadZipFile) as exc:
        parser.exit(2,f"Refusing reference bundle: {exc}\n")
    print(result)
    return 0

if __name__=="__main__":
    raise SystemExit(main())
