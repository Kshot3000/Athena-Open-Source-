"""Builds ui/vendor/molecules/proteins/*.bin and protein-data.mjs.

  python -m venv v && v/bin/pip install gemmi==0.7.5 numpy
  v/bin/python scripts/build-proteins.py folder/with/pdb-files

The folder holds one <entry>.cif.gz each. They come from the Protein Data Bank
(CC0 1.0), as kept in its public snapshots:
https://pdbsnapshots.s3.us-west-2.amazonaws.com/20240101/pub/pdb/data/structures/divided/mmCIF/

One file per protein, little endian:
  atoms     int16 x, y, z in hundredths of an angstrom, all atoms after each other
  residues  int16 number, uint8 first letter of the kind, uint8 shape
            (0 loop, 1 helix, 2 strand, 4 added where the chain is broken before it),
            uint8 atoms in it, uint8 x3 which of them carry the ribbon
            (protein: CA, C, O; DNA and RNA: C4', P or C4' again, tip of the letter)
  elements  uint8 place in ELEMENTS for every atom
"""
import json, pathlib, sys
import gemmi, numpy as np

ELEMENTS = ["C", "N", "O", "S", "P", "Fe", "Se", "Mg", "Ca", "K", "Zn", "Mn", "Cl", "Na"]
THREE = {"MSE": "M", "CRO": "X", "PCA": "Q", "HYP": "O", "DOC": "C", "SEP": "S", "TPO": "T", "CGU": "E"}
# id | entry | chains to keep (- is all) | which copy of the whole | things beside the chains that are kept
LIST = """
hemoglobin|1gzx|-|0|HEM OXY
insulin|3i40|-|0|
antibody|1igt|-|0|NAG BMA MAN FUC FUL GAL
collagen|1bkv|-|0|
gfp|1ema|-|0|
dna-polymerase|1bpy|-|0|DCT MG
nucleosome|1aoi|-|0|
rhodopsin|1u19|A|-|RET
lysozyme|1lyz|-|0|
amylase|1smd|-|0|CA
potassium-channel|1bl8|-|0|K
spike|6vxx|-|0|NAG
ferritin|2fha|-|1|
cas9|5f9r|-|0|
kinesin|3kin|-|0|ADP
atp-synthase|1e79|-|0|ATP ADP MG
dna|1bna|-|0|
"""
root = pathlib.Path(__file__).resolve().parent.parent / "ui/vendor/molecules"; out = root / "proteins"; out.mkdir(exist_ok=True)
found = {}
for line in LIST.strip().splitlines():
    name, entry, keep, copy, beside = line.split("|"); beside = beside.split()
    block = gemmi.cif.read(str(next(pathlib.Path(sys.argv[1]).glob(f"{entry}.cif*")))).sole_block()
    st = gemmi.make_structure_from_block(block); st.setup_entities(); st.remove_alternative_conformations(); st.remove_hydrogens(); st.remove_waters()
    model = st[0]; shape = {}
    for h in st.helices:
        a, b = h.start, h.end
        for ch in model:
            if ch.name == a.chain_name:
                on = False
                for r in ch:
                    if r.seqid == a.res_id.seqid: on = True
                    if on: shape[ch.name, str(r.seqid)] = 1
                    if r.seqid == b.res_id.seqid: on = False
    for sheet in st.sheets:
        for s in sheet.strands:
            for ch in model:
                if ch.name == s.start.chain_name:
                    on = False
                    for r in ch:
                        if r.seqid == s.start.res_id.seqid: on = True
                        if on: shape[ch.name, str(r.seqid)] = 2
                        if r.seqid == s.end.res_id.seqid: on = False
    chains, residues, atoms, kinds = [], [], [], []
    def put(r, letter, form, carry):
        got = [a for a in r if a.element.name in ELEMENTS]; names = [a.name for a in got]
        residues.append((r.seqid.num, ord(letter), form, len(got), *[names.index(c) if c in names else 0 for c in carry]))
        for a in got: atoms.append(a.pos.tolist()); kinds.append(ELEMENTS.index(a.element.name))
    for ch in model:
        if keep != "-" and ch.name not in keep: continue
        poly = ch.get_polymer()
        if len(poly) < 3: continue
        kind = str(poly.check_polymer_type()); nucleic = "Dna" in kind or "Rna" in kind; start, last = len(residues), None
        for r in poly:
            names = {a.name for a in r}
            if r.name == "CRO": # the lamp of the jellyfish protein: three links in one
                put(r, "X", 0, ["CA1", "C3", "O3"]); last = r["CA3"][0].pos; continue
            if not nucleic and not {"CA", "C", "O"} <= names or nucleic and "C4'" not in names: last = None; continue
            letter = THREE.get(r.name) or gemmi.find_tabulated_residue(r.name).one_letter_code.upper().strip() or "?"
            here = r["C4'" if nucleic else "CA"][0].pos
            broken = last is None or last.dist(here) > (8.5 if nucleic else 4.6); last = here
            tip = ("N1" if "N9" in names else "N3") if nucleic else None
            put(r, letter, shape.get((ch.name, str(r.seqid)), 0) + 4 * broken, ["C4'", "P" if "P" in names else "C4'", tip] if nucleic else ["CA", "C", "O"])
        entity = st.get_entity_of(poly)
        chains.append({"chain": ch.name, "kind": "dna" if "Dna" in kind else "rna" if "Rna" in kind else "protein", "same": int(entity.name), "from": start, "many": len(residues) - start})
    extra = []
    for ch in model:
        if keep != "-" and ch.name not in keep: continue
        for r in ch:
            if r.name in beside and r.entity_type != gemmi.EntityType.Polymer: extra.append([r.name, ch.name, len(residues)]); put(r, "*", 0, ["", "", ""])
    pos = np.array(atoms); turns = []
    if copy == "1":
        for gen in st.assemblies[0].generators:
            for op in gen.operators: turns.append([*[v for row in op.transform.mat.tolist() for v in row], *op.transform.vec.tolist()])
    every = np.concatenate([pos @ np.array(t[:9]).reshape(3, 3).T + np.array(t[9:]) for t in turns]) if turns else pos
    # The long way lies across, the short way toward the viewer.
    around = every - every.mean(0); _, axes = np.linalg.eigh(around.T @ around); R = axes[:, ::-1].T
    if np.linalg.det(R) < 0: R[2] *= -1
    mid = every.mean(0); placed = (pos - mid) @ R.T
    if turns: # x' = R (M (R^T x + mid) + v - mid)
        fresh = []
        for t in turns:
            M, v = np.array(t[:9]).reshape(3, 3), np.array(t[9:]); A = R @ M @ R.T; b = R @ (M @ mid + v - mid); fresh.append([round(float(n), 5) for n in [*A.flatten(), *b]])
        turns = fresh
    assert np.abs(placed).max() < 320
    blob = np.round(placed * 100).astype("<i2").tobytes()
    res = np.zeros(len(residues), dtype=[("n", "<i2"), ("k", "u1"), ("s", "u1"), ("m", "u1"), ("a", "u1"), ("b", "u1"), ("c", "u1")])
    for i, r in enumerate(residues): res[i] = r
    (out / f"{name}.bin").write_bytes(blob + res.tobytes() + bytes(kinds))
    title = gemmi.cif.as_string(block.find_value("_struct.title"))
    found[name] = {"entry": entry.upper(), "method": gemmi.cif.as_string(block.find_value("_exptl.method")), "atoms": len(atoms), "residues": len(residues), "chains": chains, "extra": extra, **({"copies": turns} if turns else {})}
    print(name, entry, title[:60], len(atoms), "atoms", len(residues), "residues", [(c["chain"], c["kind"], c["many"]) for c in chains][:8], len(extra), "beside", len(turns), "copies")
(root / "protein-data.mjs").write_text("/* Proteins and DNA for the Molecules view, from the Protein Data Bank (CC0 1.0). Built by scripts/build-proteins.py. Do not edit. */\nexport const ELEMENT_ORDER = " + json.dumps(ELEMENTS) + ";\nexport const PROTEINS = {\n" + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in found.items()) + "\n};\n")
