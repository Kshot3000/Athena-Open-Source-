"""Builds ui/vendor/molecules/molecule-data.mjs for the Molecules view.

  python -m venv v && v/bin/pip install rdkit==2026.9.3 chemicals
  v/bin/python scripts/build-molecules.py

Names and structures: the `chemicals` package (MIT), or a SMILES below that
must match a published InChIKey. Shapes: RDKit (BSD-3-Clause), ETKDG then
MMFF94, except where MEASURED gives the gas-phase geometry. `q` is how much
charge sits on each atom, in thousandths of an electron's: Gasteiger's method
as RDKit has it, an estimate from which atoms are joined. DNA and proteins:
scripts/build-proteins.py.
"""
import json, math, pathlib, sys
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem, Descriptors, rdMolDescriptors as RD
from chemicals import search_chemical
RDLogger.DisableLog("rdApp.*")

# name | other names | kind | one true line
LIST = """
water|h2o|Everyday|The bent shape leaves one side slightly negative and the other slightly positive, which is why water dissolves so much.
oxygen|o2|Air|About a fifth of the air you breathe.
nitrogen|n2|Air|Almost four fifths of the air, held together by one of the strongest bonds there is.
ozone|o3|Air|High in the atmosphere it absorbs ultraviolet light from the Sun.
carbon dioxide|co2|Air|You breathe it out, plants take it in, and it traps heat in the atmosphere.
carbon monoxide|co|Air|Poisonous because it binds to the iron in blood far more tightly than oxygen does.
methane|ch4,natural gas|Air|The main part of natural gas. Its four hydrogens point to the corners of a tetrahedron.
ammonia|nh3|Everyday|Mostly made to produce fertiliser, which helps grow much of the world's food.
nitrous oxide|n2o,laughing gas|Air|Laughing gas, used by dentists as a mild sedative.
hydrogen|h2|Air|The lightest gas of all. Stars shine by joining it into helium.
sulfur dioxide|so2|Air|Given off by volcanoes and by burning coal. In rain it turns into acid.
hydrogen sulfide|h2s|Air|The smell of rotten eggs.
hydrogen peroxide|h2o2|Everyday|Two oxygens joined by a weak bond, which is why it breaks down and bleaches.
sulfuric acid|h2so4,sulphuric acid,battery acid|Everyday|The acid in car batteries.
ethanol|alcohol,ethyl alcohol,drinking alcohol|Everyday|The alcohol in beer and wine, made by yeast from sugar.
methanol|methyl alcohol,wood alcohol|Everyday|The simplest alcohol, and poisonous to drink.
propane|bottled gas|Everyday|Bottled as a fuel for heating and cooking.
octane|n-octane|Everyday|One of the hydrocarbons found in petrol.
acetone|nail polish remover|Everyday|The solvent in many nail polish removers.
acetic acid|vinegar,ethanoic acid|Food|The acid that makes vinegar sour.
formaldehyde|methanal|Everyday|The simplest aldehyde, used in resins and as a preservative.
isopropanol|isopropyl alcohol,rubbing alcohol|Everyday|Rubbing alcohol, used to clean skin and screens.
glycerol|glycerin,glycerine|Everyday|Sweet and thick. It holds three fatty acids together in every fat.
ethylene glycol|antifreeze|Everyday|Antifreeze. It tastes sweet, but it is poisonous.
formic acid|ant sting|Everyday|The sting of some ants.
linalool|lavender|Everyday|One of the main smells of lavender.
geraniol|rose,roses|Everyday|One of the main smells of roses.
camphor||Everyday|The sharp, cool smell of vapour rubs.
deet|diethyltoluamide,mosquito repellent,insect repellent|Everyday|The part of many sprays that keeps mosquitoes away.
benzene||Rings|Six carbons in a flat ring that share their electrons evenly.
naphthalene|mothballs|Rings|Two benzene rings side by side. It is the smell of old mothballs.
cyclohexane||Rings|A ring that puckers into the shape of a chair.
adamantane||Rings|A cage of ten carbons, cut from the same pattern as diamond.
cubane||Rings|Eight carbons at the corners of a cube, with strained square corners.
glucose|sugar,dextrose,blood sugar|Food|The sugar your blood carries to feed your cells.
sucrose|table sugar|Food|Table sugar: glucose and fructose joined together.
fructose|fruit sugar|Food|The sugar in fruit and honey.
lactose|milk sugar|Food|The sugar in milk: glucose and galactose joined together.
sucralose|splenda|Food|A sweetener made from sugar, with chlorine in place of three of its hydroxyl groups.
citric acid||Food|The sour taste of lemons.
lactic acid||Food|Made by the bacteria that turn milk into yoghurt.
caffeine|coffee|Food|It keeps you awake by blocking the receptors for adenosine, a molecule that makes you sleepy.
theobromine|chocolate|Food|The mild stimulant in chocolate. It has one methyl group fewer than caffeine.
capsaicin|chili,chilli,chili pepper,hot pepper|Food|The heat in chillies. It sets off the nerve sensors that normally detect burning heat.
vanillin|vanilla|Food|The main smell of vanilla.
cinnamaldehyde|cinnamon|Food|What makes cinnamon smell and taste of cinnamon.
menthol|mint,peppermint|Food|It feels cool because it triggers the nerve sensors that detect cold.
limonene|orange,orange peel|Food|The smell of orange peel.
eugenol|cloves,clove|Food|The smell of cloves.
isoamyl acetate|banana,bananas|Food|The smell of bananas.
allicin|garlic|Food|The sharp smell of freshly crushed garlic.
piperine|pepper,black pepper|Food|The bite of black pepper.
allyl isothiocyanate|mustard,wasabi,horseradish|Food|The heat of mustard, horseradish and wasabi. It goes up the nose because it turns to vapour easily.
glutamic acid|glutamate,umami,msg|Food|The savoury taste of ripe tomatoes and old cheese.
resveratrol||Food|Found in the skin of red grapes.
aspartame|sweetener|Food|A sweetener about two hundred times sweeter than sugar.
curcumin|turmeric|Food|The yellow colour of turmeric.
lycopene|tomato|Food|The red of ripe tomatoes.
beta-carotene|carotene,carrot,beta carotene|Food|The orange of carrots. Your body can turn it into vitamin A.
aspirin|acetylsalicylic acid|Medicine|A painkiller first sold in 1899, made from a relative of a compound in willow bark.
ibuprofen|advil|Medicine|It eases pain by blocking the enzymes that make prostaglandins.
acetaminophen|paracetamol,tylenol|Medicine|Known as paracetamol in much of the world.
penicillin G|penicillin,benzylpenicillin|Medicine|Its strained square ring stops bacteria from building their walls.
morphine||Medicine|A strong painkiller from the opium poppy.
quinine|tonic water|Medicine|A malaria treatment from tree bark, and the bitter taste of tonic water.
lidocaine||Medicine|A local anaesthetic. It stops nerves from sending pain signals.
metformin||Medicine|A common treatment for type 2 diabetes.
atorvastatin|lipitor|Medicine|It lowers cholesterol by slowing the enzyme in the liver that makes it.
lisinopril|zestril|Medicine|A blood pressure medicine. The first of its family was modelled on a snake's venom.
amlodipine|norvasc|Medicine|A blood pressure medicine that relaxes the walls of the arteries.
losartan|cozaar|Medicine|It lowers blood pressure by blocking a hormone that tightens the arteries.
omeprazole|prilosec|Medicine|It lowers stomach acid by switching off the pumps that make it.
amoxicillin||Medicine|A close relative of penicillin, with the same strained square ring.
naproxen|aleve|Medicine|It eases pain in the same way as ibuprofen.
salbutamol|albuterol,ventolin|Medicine|The medicine in many inhalers. It opens the airways of the lungs.
cetirizine|zyrtec|Medicine|An allergy medicine. It blocks the receptors for histamine.
diphenhydramine|benadryl|Medicine|An allergy medicine that also makes people sleepy.
sertraline|zoloft|Medicine|An antidepressant. It keeps serotonin between nerve cells for longer.
fluoxetine|prozac|Medicine|An antidepressant. It keeps serotonin between nerve cells for longer.
sumatriptan|imitrex|Medicine|A migraine medicine shaped much like serotonin.
prednisone||Medicine|It calms the immune system. The body first turns it into its active form.
warfarin|coumadin|Medicine|It slows blood clotting by getting in the way of vitamin K.
naloxone|narcan|Medicine|It pushes opioids off their receptors and can reverse an overdose.
levothyroxine|thyroxine,synthroid|Medicine|The thyroid hormone, with four atoms of iodine.
sildenafil|viagra|Medicine|Sold as Viagra. It was first studied as a heart medicine.
dopamine||Brain and body|A messenger in the brain involved in movement and reward.
serotonin||Brain and body|A messenger involved in mood. Most of it is made in the gut.
epinephrine|adrenaline|Brain and body|Adrenaline, the hormone behind a racing heart.
gamma-aminobutyric acid|gaba|Brain and body|The main messenger that calms nerve cells down.
progesterone||Brain and body|The hormone that prepares the womb for pregnancy.
creatine||Brain and body|It helps muscles make ATP again quickly.
dronabinol|thc,tetrahydrocannabinol,cannabis|Brain and body|The part of cannabis that makes people high. It fits receptors the brain has for its own messengers.
cannabidiol|cbd|Brain and body|The other well-known part of cannabis. It does not make people high.
melatonin|sleep hormone|Brain and body|The hormone that tells your body it is night.
histamine||Brain and body|It causes the itching and sneezing of an allergy.
acetylcholine||Brain and body|The messenger that nerves use to tell muscles to move.
nicotine|tobacco|Brain and body|The addictive part of tobacco. The plant makes it to poison insects.
testosterone||Brain and body|A hormone built on the four rings that all steroids share.
estradiol|estrogen,oestrogen|Brain and body|The main form of oestrogen. It differs from testosterone by only a few atoms.
cortisol|hydrocortisone,stress hormone|Brain and body|A hormone released during stress.
cholesterol||Brain and body|It stiffens cell membranes, and the body makes steroid hormones from it.
adenosine triphosphate|atp|Brain and body|ATP carries energy inside every living cell, in its chain of three phosphates.
ascorbic acid|vitamin c|Vitamins|Vitamin C. Most animals make their own, but people cannot.
retinol|vitamin a|Vitamins|Vitamin A. Your eyes use a form of it to detect light.
thiamine|vitamin b1|Vitamins|Vitamin B1, the first of the B vitamins.
niacin|vitamin b3,nicotinic acid|Vitamins|Vitamin B3.
riboflavin|vitamin b2|Vitamins|Vitamin B2. It is bright yellow.
pyridoxine|vitamin b6|Vitamins|Vitamin B6. The body uses it to build and take apart amino acids.
biotin|vitamin b7,vitamin h|Vitamins|Vitamin B7. The body uses it to make fats and sugar.
folic acid|folate,vitamin b9|Vitamins|Vitamin B9. Cells need it to copy their DNA.
cholecalciferol|vitamin d,vitamin d3|Vitamins|Vitamin D3, which your skin makes in sunlight.
alpha-tocopherol|vitamin e,tocopherol|Vitamins|Vitamin E. The long tail lets it sit inside cell membranes.
phylloquinone|vitamin k,vitamin k1|Vitamins|Vitamin K, from green leaves. Blood cannot clot without it.
adenine||Building blocks of life|One of the four letters of DNA. It pairs with thymine.
thymine||Building blocks of life|One of the four letters of DNA. It pairs with adenine.
guanine||Building blocks of life|One of the four letters of DNA. It pairs with cytosine.
cytosine||Building blocks of life|One of the four letters of DNA. It pairs with guanine.
uracil||Building blocks of life|It takes the place of thymine in RNA.
glycine||Building blocks of life|The smallest of the amino acids that proteins are made from.
tryptophan||Building blocks of life|An amino acid you must get from food. The body makes serotonin from it.
urea||Building blocks of life|How your body gets rid of spare nitrogen.
stearic acid|saturated fat|Building blocks of life|A saturated fatty acid. With no double bonds, its tail can lie straight.
oleic acid|olive oil|Building blocks of life|The main fatty acid in olive oil. One double bond puts a kink in its tail.
docosahexaenoic acid|dha,omega 3,omega-3,fish oil|Building blocks of life|A fat from fish. The brain and the eyes hold a lot of it.
indigo|blue jeans|Everyday|The blue dye of denim.
"""
SMILES = {  # name: (SMILES, published InChIKey)
    "geraniol": ("CC(C)=CCC/C(C)=C/CO", "GLZPCOQZEFWAFX-JXMROGBWSA-N"),
    "atorvastatin": ("CC(C)c1n(CC[C@@H](O)C[C@@H](O)CC(=O)O)c(-c2ccc(F)cc2)c(-c2ccccc2)c1C(=O)Nc1ccccc1", "XUKUURHRXDUEBC-KAYWLYCHSA-N"),
    "lisinopril": ("NCCCC[C@H](N[C@@H](CCc1ccccc1)C(=O)O)C(=O)N1CCC[C@H]1C(=O)O", "RLAWWYSOJDYHDC-BZSNNMDCSA-N"),
    "losartan": ("CCCCc1nc(Cl)c(CO)n1Cc1ccc(-c2ccccc2-c2nnn[nH]2)cc1", "PSIFNNKUMBGKDQ-UHFFFAOYSA-N"),
    "cetirizine": ("OC(=O)COCCN1CCN(CC1)C(c1ccccc1)c1ccc(Cl)cc1", "ZKLPARSLTMPFCP-UHFFFAOYSA-N"),
    "sertraline": ("CN[C@H]1CC[C@@H](c2ccc(Cl)c(Cl)c2)c2ccccc12", "VGKDLMBJGBXTGI-SJCJKPOMSA-N"),
    "docosahexaenoic acid": ("CC/C=C\\C/C=C\\C/C=C\\C/C=C\\C/C=C\\C/C=C\\CCC(=O)O", "MBMBGCFOFBJSGT-KUBAVDMBSA-N"),
    "limonene": ("CC1=CC[C@@H](CC1)C(C)=C", "XMGQYMWWDOXHJM-JTQLQIEISA-N"),
    "cannabidiol": ("CCCCCc1cc(O)c([C@@H]2C=C(C)CC[C@H]2C(C)=C)c(O)c1", "QHMBSVQNZZTUGM-ZWKOTPCHSA-N"),
    "lactose": ("OC[C@H]1O[C@@H](O[C@H]2[C@H](O)[C@@H](O)[C@H](O)O[C@@H]2CO)[C@H](O)[C@@H](O)[C@H]1O", "GUBGYTABKSRVRQ-DCSYEGIMSA-N"),
    "fructose": ("OC[C@@]1(O)OC[C@@H](O)[C@@H](O)[C@@H]1O", "LKDRXBCSQODPBY-ARQDHWQXSA-N"),
    "phylloquinone": ("CC1=C(C/C=C(\\C)CCC[C@H](C)CCC[C@H](C)CCCC(C)C)C(=O)c2ccccc2C1=O", "MBWXNTAXLNYFJB-NKFFZRIASA-N"),
    "nicotine": ("CN1CCC[C@H]1c1cccnc1", "SNICXCGAKADSCV-JTQLQIEISA-N"),
    "menthol": ("CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O", "NOOLISFMXDJSKH-KXUCPTDWSA-N"),
    "glucose": ("OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O", "WQZGKKKJIJFFOK-VFUOTHLCSA-N"),
    "sucrose": ("OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O", "CZMRCDWAGMRECN-UGDNZRGBSA-N"),
    "quinine": ("C=C[C@H]1CN2CC[C@H]1C[C@H]2[C@H](O)c1ccnc2ccc(OC)cc12", "LOUPRKONTZGTKE-WZBLMQSHSA-N"),
    "sildenafil": ("CCCc1nn(C)c2c1nc([nH]c2=O)-c1cc(ccc1OCC)S(=O)(=O)N1CCN(C)CC1", "BNRNXUUZRGQAQC-UHFFFAOYSA-N"),
    "adenosine triphosphate": ("Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)(O)OP(=O)(O)OP(=O)(O)O)[C@@H](O)[C@H]1O", "ZKHQWZAMYRWXGA-KQYNXXCUSA-N"),
    "riboflavin": ("Cc1cc2nc3c(=O)[nH]c(=O)nc-3n(C[C@H](O)[C@H](O)[C@H](O)CO)c2cc1C", "AUNGANRZJHBGPY-SCRDCRAPSA-N"),
    "lactic acid": ("C[C@H](O)C(=O)O", "JVTAAEKCZFNVCJ-REOHCLBHSA-N"),
    "ibuprofen": ("CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O", "HEFNNWSXXWATRW-JTQLQIEISA-N"),
}
USUAL = {"ammonia": "NH3", "sulfuric acid": "H2SO4", "sulfur dioxide": "SO2", "hydrogen sulfide": "H2S", "hydrogen peroxide": "H2O2"}  # how people write them
SHOWN = {"deet": "DEET", "gamma-aminobutyric acid": "GABA", "dronabinol": "THC", "docosahexaenoic acid": "DHA, an omega-3 fat"}  # how people say them
r = math.radians
MEASURED = {  # gas-phase geometry, in the order the SMILES gives the atoms (hydrogens last)
    "water": [(0, 0, 0), (0.9572, 0, 0), (0.9572 * math.cos(r(104.52)), 0.9572 * math.sin(r(104.52)), 0)],
    "oxygen": [(0, 0, 0), (1.208, 0, 0)], "nitrogen": [(0, 0, 0), (1.098, 0, 0)], "carbon monoxide": [(0, 0, 0), (1.128, 0, 0)],
    "carbon dioxide": [(0, 0, 0), (1.162, 0, 0), (-1.162, 0, 0)],
    "hydrogen": [(0, 0, 0), (0.7414, 0, 0)], "hydrogen sulfide": [(0, 0, 0), (1.336, 0, 0), (1.336 * math.cos(r(92.1)), 1.336 * math.sin(r(92.1)), 0)],
    "sulfur dioxide": [(1.431, 0, 0), (0, 0, 0), (1.431 * math.cos(r(119.3)), 1.431 * math.sin(r(119.3)), 0)],
    "ozone": [(1.278, 0, 0), (0, 0, 0), (1.278 * math.cos(r(116.8)), 1.278 * math.sin(r(116.8)), 0)],
}
# Parts she can point at, most telling first.
FEATURES = [
    ("lactam", "O=C1NCC1"), ("triphosphate", "OP(=O)(O)OP(=O)(O)OP(=O)(O)O"), ("steroid", "[#6]1~[#6]~[#6]~[#6]2~[#6](~[#6]~1)~[#6]~[#6]~[#6]1~[#6]~2~[#6]~[#6]~[#6]2~[#6]~[#6]~[#6]~[#6]~1~2"),
    ("acid", "[CX3](=O)[OX2H1]"), ("ester", "[#6][CX3](=O)[OX2H0][#6]"), ("sulfonyl", "[#16](=O)(=O)"), ("amide", "[NX3][CX3](=[OX1])[#6]"),
    ("aldehyde", "[CX3H1,CX3H2](=O)"), ("ketone", "[#6][CX3](=O)[#6]"), ("phenol", "c[OX2H]"), ("alcohol", "[CX4][OX2H]"),
    ("charged", "[NX4+]"), ("amine", "[NX3;H2,H1,H0;!$(N-[C,S,P]=[O,N]);!$(N-a);!$(N~[!#6;!#1])]([#6])"), ("nitro_ring", "[n]"), ("ether", "[#6;!$(C=O)][OX2H0][#6;!$(C=O)]"), ("double", "[CX3;!$(C=O)]=[CX3]"),
]
chain = Chem.MolFromSmarts("[CX3]=[CX3]-[CX3]=[CX3]-[CX3]=[CX3]")
tail = Chem.MolFromSmarts("[CX4;H2]~[CX4;H2]~[CX4;H2]~[CX4;H2]~[CX4;H2]~[CX4;H2]")

def features(mol):
    found, used = [], set()
    def add(kind, atoms):
        atoms = sorted(set(atoms))
        if len(set(atoms) - used) * 2 >= len(atoms): found.append([kind, atoms]); used.update(atoms)
    heavy = mol.GetNumHeavyAtoms()
    if heavy < 4: return []
    long = {i for m in mol.GetSubstructMatches(chain, maxMatches=9999) for i in m}
    if len(long) >= 10: add("conjugated", long)
    long = {i for m in mol.GetSubstructMatches(tail, maxMatches=9999) for i in m if not mol.GetAtomWithIdx(i).IsInRing()}
    if len(long) >= 7: add("tail", long)
    rings = [list(x) for x in mol.GetRingInfo().AtomRings()]
    flat = [x for x in rings if all(mol.GetAtomWithIdx(i).GetIsAromatic() for i in x)]
    for kind, smarts in FEATURES[:3]:
        hits = mol.GetSubstructMatches(Chem.MolFromSmarts(smarts))
        if hits: add(kind, hits[0])
    benz = [x for x in flat if len(x) == 6 and all(mol.GetAtomWithIdx(i).GetSymbol() == "C" for i in x)]
    if benz: add("benzene" if len(benz) == 1 else "benzenes", [i for x in benz for i in x])
    if [x for x in flat if x not in benz]: add("hetero", [i for x in flat if x not in benz for i in x])
    for kind, smarts in FEATURES[3:]:
        if kind == "nitro_ring" or (kind == "double" and any(f[0] == "conjugated" for f in found)): continue
        hits = mol.GetSubstructMatches(Chem.MolFromSmarts(smarts))
        if kind == "alcohol" and len(hits) > 2: add("alcohols", [i for h in hits for i in h])
        elif hits: add(kind, hits[0])
    return [f for f in found if len(f[1]) < heavy or f[0] in ("steroid", "benzene", "benzenes")][:5]

def shape(name, mol):
    if name in MEASURED:
        conf = Chem.Conformer(mol.GetNumAtoms())
        for i, p in enumerate(MEASURED[name]): conf.SetAtomPosition(i, p)
        return conf, "measured"
    params = AllChem.ETKDGv3(); params.randomSeed = 7
    ids = list(AllChem.EmbedMultipleConfs(mol, 60, params)); assert ids, name
    energy = [e if ok == 0 else 1e9 for ok, e in AllChem.MMFFOptimizeMoleculeConfs(mol, maxIters=20000)]
    assert min(energy) < 1e8, name
    # Of the shapes within 3 kcal/mol of the lowest, the most open one shows best.
    best = max((i for i in ids if energy[i] < min(energy) + 3), key=lambda i: RD.CalcRadiusOfGyration(mol, confId=i))
    return mol.GetConformer(best), "computed"

def charges(mol):
    AllChem.ComputeGasteigerCharges(mol); q = [a.GetDoubleProp("_GasteigerCharge") for a in mol.GetAtoms()]
    return [] if any(x != x or abs(x) > 3 for x in q) else [int(round(x * 1000)) for x in q]

def pack(points):
    """Centre, then turn so the widest side faces the viewer. Never mirrors."""
    import numpy as np
    p = np.array(points, float); p -= p.mean(0)
    _, axes = np.linalg.eigh(p.T @ p); axes = axes[:, ::-1]
    if np.linalg.det(axes) < 0: axes[:, 2] *= -1
    return [int(round(v * 1000)) for row in p @ axes for v in row]

out = []
for line in LIST.strip().splitlines():
    name, other, kind, about = line.split("|")
    if name in SMILES: smiles, key = SMILES[name]
    else: found = search_chemical(name); smiles, key = found.smiles, found.InChI_key
    base = Chem.MolFromSmiles(smiles)
    assert Chem.MolToInchiKey(base) == key, (name, Chem.MolToInchiKey(base), key)
    mol = Chem.AddHs(base); conf, how = shape(name, mol)
    if how == "computed":  # the 3D shape must still be the same molecule, handedness included
        back = Chem.Mol(mol); Chem.RemoveStereochemistry(back); Chem.AssignStereochemistryFrom3D(back, conf.GetId())
        want = {i for i, _ in Chem.FindMolChiralCenters(base)}
        assert dict(Chem.FindMolChiralCenters(mol, force=True)).items() >= {(i, t) for i, t in Chem.FindMolChiralCenters(back) if i in want}, name
    p = conf.GetPositions()
    aromatic = Chem.BondType.AROMATIC
    out.append(dict(id=name.lower().replace(" ", "-"), name=SHOWN.get(name) or name[0].upper() + name[1:], other=[x for x in [*other.split(","), *([name] if name in SHOWN else [])] if x], kind=kind, about=about, how=how,
        formula=USUAL.get(name) or RD.CalcMolFormula(base), mass=round(Descriptors.MolWt(base), 2), atoms=" ".join(a.GetSymbol() for a in mol.GetAtoms()), at=pack(p),
        bonds=[v for b in mol.GetBonds() for v in (b.GetBeginAtomIdx(), b.GetEndAtomIdx(), 4 if b.GetBondType() == aromatic else int(b.GetBondTypeAsDouble()))], q=charges(mol), parts=features(base)))

def lattice(ident, name, other, about, atoms, points, cut, formula, how):
    bonds = [v for i in range(len(points)) for j in range(i) if math.dist(points[i], points[j]) < cut for v in (j, i, 1)]
    out.append(dict(id=ident, name=name, other=other, kind="Crystals and carbon", about=about, how=how, formula=formula, mass=0, atoms=" ".join(atoms), at=pack(points), bonds=bonds, parts=[]))
grid = [(x, y, z) for x in range(5) for y in range(5) for z in range(5)]
lattice("salt", "Salt", ["table salt", "sodium chloride", "nacl", "halite"], "Sodium and chlorine take turns in every direction, which is why salt grains are little cubes.", ["Na" if sum(g) % 2 else "Cl" for g in grid], [tuple(2.82 * v for v in g) for g in grid], 2.9, "NaCl", "crystal")
a = 3.567; cells = [(x, y, z) for x in range(3) for y in range(3) for z in range(3)]
pts = [tuple(a * (c[i] + o[i]) for i in range(3)) for c in cells for o in ((0, 0, 0), (0, .5, .5), (.5, 0, .5), (.5, .5, 0), (.25, .25, .25), (.25, .75, .75), (.75, .25, .75), (.75, .75, .25))]
near = [sum(math.dist(p, q) < 1.6 for q in pts) - 1 for p in pts]; pts = [p for p, n in zip(pts, near) if n > 1]
lattice("diamond", "Diamond", ["diamonds"], "Every carbon holds four others in a network with no weak direction, which makes diamond so hard.", ["C"] * len(pts), pts, 1.6, "C", "crystal")
def sheet(n, z, shift):
    b = 1.42; hexes = [(math.sqrt(3) * b * (q + s / 2), 1.5 * b * s) for q in range(-n, n + 1) for s in range(-n, n + 1) if abs(q + s) <= n]
    pts = {(round(x + b * math.sin(k * math.pi / 3), 2), round(y + b * math.cos(k * math.pi / 3), 2)): (x + b * math.sin(k * math.pi / 3), y + b * math.cos(k * math.pi / 3) + shift, z) for x, y in hexes for k in range(6)}
    kept = []
    for p in pts.values():
        if all(math.dist(p, q) > 0.2 for q in kept): kept.append(p)
    return kept
pts = sheet(3, 0, 0) + sheet(3, 3.35, 1.42) + sheet(3, 6.7, 0)
lattice("graphite", "Graphite", ["graphene", "pencil", "pencil lead"], "Strong flat sheets that only cling loosely to each other. They slide apart when you write with a pencil.", ["C"] * len(pts), pts, 1.5, "C", "crystal")
n, b = 10, 1.42; radius = n * math.sqrt(3) * b / (2 * math.pi)
pts = [(radius * math.cos(2 * math.pi * (i + h) / n), radius * math.sin(2 * math.pi * (i + h) / n), z0 + 3 * b * k) for k in range(5) for i in range(n) for h, z0 in ((0, 0), (0, b), (.5, 1.5 * b), (.5, 2.5 * b))]
lattice("nanotube", "Carbon nanotube", ["nanotube"], "A sheet of carbon rolled into a tube about a nanometre wide, many times stronger than steel for its weight.", ["C"] * len(pts), pts, 1.6, "C", "model")
# A buckyball is an icosahedron with its corners cut off. Bond lengths as measured: 1.458 round the pentagons, 1.401 between them.
g = (1 + math.sqrt(5)) / 2; edge = 1.401 + 2 * 1.458
ico = [tuple(v * edge / 2 for v in q) for i in (1, -1) for j in (g, -g) for q in ((0, i, j), (i, j, 0), (j, 0, i))]
pts = [tuple(p[k] + (q[k] - p[k]) * 1.458 / edge for k in range(3)) for p in ico for q in ico if p != q and math.dist(p, q) < edge * 1.01]
lattice("fullerene", "Buckyball", ["fullerene", "buckminsterfullerene", "c60", "bucky ball"], "Sixty carbons arranged like the seams of a football.", ["C"] * len(pts), pts, 1.5, "C60", "measured")

for m in out: print(m["name"], m["formula"], m["mass"], m["how"], len(m["atoms"].split()), [p[0] for p in m["parts"]])
target = pathlib.Path(__file__).parent.parent / "ui/vendor/molecules/molecule-data.mjs"; target.parent.mkdir(exist_ok=True)
SHAPE, dumps, by = ("at", "bonds", "q", "parts"), lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=False), "Built by scripts/build-molecules.py with RDKit (BSD-3-Clause) and chemicals (MIT). Do not edit."
# The names are read with every start, because a question may name one; the shapes only with the page.
target.write_text(f"/* Names and facts of the molecules in the Molecules view. {by} */\nexport const MOLECULES = [\n" + ",\n".join(dumps({k: v for k, v in m.items() if k not in SHAPE}) for m in out) + "\n];\n")
target.with_name("molecule-shapes.mjs").write_text(f"/* Shapes for the Molecules view, read when it is opened. {by} Positions are thousandths of an angstrom. */\nexport const SHAPES = {{\n" + ",\n".join(dumps(m["id"]) + ":" + dumps({k: m[k] for k in SHAPE if k in m}) for m in out) + "\n};\n")
print(len(out), target.stat().st_size)
