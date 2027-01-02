/**
 * HEARD-MEDICINE-1: "can I take Zyrtec with ibuprofen", said aloud, came through as "Zertec", and her own checked answers
 * about medicines never saw the name. 1,169 sentences with 439 names were spoken in six voices with a little noise and heard
 * by the Whisper she uses: 23 in 100 names came out as they are written, and 62 in 100 after this. A name that was heard is compared by its sound
 * with the names below. Only what was HEARD comes through here, and the chat shows what she took it for.
 *
 * The rule that matters: never one medicine for another. So the sounds are the same, or one apart with hardly another
 * letter and no other medicine near. A name that is written right is never touched, two names with one sound are left alone, and an ordinary word that sounds like a medicine stays that word.
 */
const NAMES = `
Tylenol Advil Motrin Aleve Benadryl Claritin Zyrtec Allegra Xyzal Flonase Nasacort Nasonex Afrin Sudafed Mucinex Robitussin Delsym NyQuil
DayQuil Theraflu VapoRub Cepacol Chloraseptic Excedrin Midol Pamprin Bufferin Ecotrin Tums Rolaids Maalox Mylanta Gaviscon Pepto Imodium
Kaopectate Lomotil Dramamine Bonine Zofran Pepcid Zantac Prilosec Nexium Prevacid Protonix Miralax Colace Dulcolax Senokot Metamucil
Benefiber Citrucel Gas-X Lactaid Pedialyte Neosporin Polysporin Bactroban Lamisil Lotrimin Tinactin Monistat Desitin Aquaphor Eucerin
Cetaphil CeraVe Aveeno Cortizone Voltaren Bengay Biofreeze Salonpas Orajel Anbesol Visine Systane Debrox Ambien Lunesta Unisom ZzzQuil
melatonin Xanax Ativan Klonopin Valium Buspar Prozac Zoloft Lexapro Celexa Paxil Effexor Cymbalta Pristiq Wellbutrin Trintellix Remeron
trazodone Seroquel Abilify Risperdal Zyprexa Latuda Lamictal Depakote Adderall Ritalin Concerta Vyvanse Strattera Focalin Intuniv Lipitor
Crestor Zocor Pravachol Norvasc lisinopril losartan Diovan Benicar Coreg Toprol metoprolol atenolol propranolol carvedilol amlodipine
hydrochlorothiazide furosemide Lasix spironolactone Eliquis Xarelto warfarin Coumadin Plavix clopidogrel Brilinta Pradaxa digoxin amiodarone
metformin Glucophage Januvia Jardiance Farxiga Ozempic Wegovy Mounjaro Zepbound Trulicity Victoza Saxenda Rybelsus semaglutide tirzepatide
liraglutide Lantus Humalog Novolog Tresiba glipizide glyburide Synthroid levothyroxine prednisone methylprednisolone Medrol dexamethasone
hydrocortisone cortisone albuterol Ventolin ProAir Symbicort Advair Singulair montelukast Spiriva Trelegy Flovent amoxicillin Augmentin
azithromycin Zithromax Z-Pak doxycycline cephalexin Keflex ciprofloxacin Cipro Levaquin Bactrim clindamycin penicillin nitrofurantoin
Macrobid metronidazole Flagyl Diflucan fluconazole nystatin acyclovir Valtrex valacyclovir Tamiflu oseltamivir Paxlovid Xofluza ibuprofen
acetaminophen naproxen diclofenac meloxicam celecoxib Celebrex gabapentin Neurontin Lyrica pregabalin cyclobenzaprine Flexeril tizanidine
methocarbamol Robaxin baclofen tramadol Ultram hydrocodone Vicodin Norco oxycodone Percocet OxyContin morphine codeine fentanyl naloxone
Narcan buprenorphine Suboxone methadone naltrexone Vivitrol sumatriptan Imitrex rizatriptan Maxalt Nurtec Ubrelvy Aimovig topiramate Topamax
Keppra levetiracetam Dilantin phenytoin carbamazepine Tegretol atorvastatin simvastatin rosuvastatin pravastatin omeprazole esomeprazole
pantoprazole famotidine ranitidine cimetidine ondansetron loperamide bisacodyl docusate simethicone loratadine cetirizine fexofenadine
levocetirizine diphenhydramine doxylamine guaifenesin dextromethorphan pseudoephedrine phenylephrine fluticasone oxymetazoline ketoconazole
clotrimazole miconazole terbinafine bacitracin mupirocin lidocaine benzocaine tretinoin adapalene Differin Accutane isotretinoin minoxidil
Rogaine finasteride Propecia Viagra sildenafil Cialis tadalafil tamsulosin Flomax oxybutynin Myrbetriq estradiol Mirena Nexplanon Nuvaring
levonorgestrel misoprostol mifepristone Humira Enbrel Remicade Stelara Skyrizi Rinvoq Dupixent Otezla methotrexate Plaquenil
hydroxychloroquine allopurinol colchicine febuxostat Fosamax alendronate Prolia Reclast sertraline fluoxetine escitalopram citalopram
paroxetine venlafaxine duloxetine bupropion mirtazapine amitriptyline nortriptyline quetiapine aripiprazole olanzapine risperidone lorazepam
alprazolam clonazepam diazepam temazepam zolpidem eszopiclone hydroxyzine Vistaril buspirone lamotrigine donepezil Aricept memantine Namenda
Requip ropinirole Mirapex carbidopa levodopa Sinemet EpiPen epinephrine ramipril benazepril enalapril valsartan olmesartan irbesartan
telmisartan linezolid tinidazole phenelzine Nardil tranylcypromine clonidine guanfacine methylphenidate lisdexamfetamine atomoxetine
modafinil Provigil Chantix varenicline Nicorette apixaban rivaroxaban dabigatran ticagrelor Shingrix Gardasil Prevnar Pneumovax paracetamol
Calpol Nurofen Strepsils Gravol Buscopan Lemsip Panadol Voltarol xylitol curcumin echinacea elderberry ginkgo probiotic prebiotics psyllium
glucosamine chondroitin niacin riboflavin thiamine cobalamin quercetin berberine chlorella valerian chamomile St-John's-wort
`.trim().split(/\s+/);
/** Asked about less often: taken only when the sound is the very same, and never as a guess. */
const RARE = `
prednisolone hydralazine chlorpromazine chlorthalidone Janumet Jantoven Novolin Humulin Brintellix Fetzima Lovenox Levemir Basaglar Toujeo
Lopressor Zestril Prinivil Cozaar Hyzaar Micardis Atacand Avapro Altace Tenormin Inderal Bystolic nebivolol bisoprolol nifedipine diltiazem
verapamil Cardizem isosorbide nitroglycerin ranolazine Entresto Aldactone torsemide bumetanide potassium Zetia ezetimibe Repatha Praluent
fenofibrate gemfibrozil Lovaza sitagliptin empagliflozin dapagliflozin dulaglutide exenatide Byetta Bydureon pioglitazone glimepiride Amaryl
liothyronine Cytomel methimazole Tirosint ketorolac Toradol etodolac nabumetone indomethacin piroxicam Arthrotec oxaprozin Percodan
hydromorphone Dilaudid tapentadol Nucynta oxymorphone carisoprodol Skelaxin metaxalone dantrolene Zanaflex cefdinir cefuroxime ceftriaxone
cefadroxil erythromycin clarithromycin Biaxin levofloxacin moxifloxacin tetracycline minocycline vancomycin sulfamethoxazole trimethoprim
ivermectin albendazole permethrin terconazole griseofulvin famciclovir Famvir Zovirax Denavir Biktarvy Descovy Truvada Epclusa Harvoni
budesonide Pulmicort formoterol Dulera tiotropium ipratropium Atrovent Combivent levalbuterol Xopenex mometasone triamcinolone Kenalog
clobetasol betamethasone Elidel Eucrisa Opzelura azelastine Astelin Patanol Pataday olopatadine ketotifen Zaditor latanoprost Xalatan timolol
brimonidine Lumigan Restasis Xiidra metoclopramide Reglan promethazine Phenergan prochlorperazine Compazine meclizine Antivert scopolamine
dicyclomine Bentyl hyoscyamine Linzess Amitiza Trulance lactulose Xifaxan mesalamine sulfasalazine sucralfate Carafate lansoprazole
rabeprazole nizatidine Dexilant Vraylar Rexulti Caplyta Geodon ziprasidone haloperidol Haldol clozapine lurasidone Luvox fluvoxamine
vortioxetine vilazodone Viibryd doxepin imipramine desipramine clomipramine Anafranil trifluoperazine desvenlafaxine milnacipran Savella
valproate divalproex oxcarbazepine Trileptal zonisamide lacosamide Vimpat primidone phenobarbital Horizant Xcopri butalbital Fioricet
Fiorinal Relpax Zomig Qulipta Emgality Ajovy amantadine rasagiline selegiline pramipexole entacapone benztropine Cogentin tetrabenazine
Ingrezza Austedo galantamine rivastigmine Exelon Dexedrine dextroamphetamine dexmethylphenidate Evekeo Qelbree armodafinil Nuvigil Belsomra
Dayvigo Rozerem ramelteon Silenor triazolam Halcion chlordiazepoxide Librium oxazepam butabarbital dutasteride Avodart Proscar Hytrin
terazosin doxazosin Cardura alfuzosin tolterodine Detrol Vesicare solifenacin mirabegron Gemtesa Levitra vardenafil Stendra Addyi clomiphene
Clomid letrozole anastrozole tamoxifen exemestane raloxifene Evista Boniva ibandronate risedronate Actonel Forteo Evenity leflunomide Arava
azathioprine Imuran mycophenolate tacrolimus Prograf cyclosporine Cosentyx Taltz Tremfya Cimzia Simponi Orencia Actemra Xeljanz Olumiant
Entyvio Tysabri Ocrevus Copaxone Tecfidera Gilenya Aubagio Keytruda Opdivo Herceptin Ibrance Revlimid capecitabine hydroxyurea Procrit
Neupogen heparin enoxaparin dipyridamole Aggrenox pentoxifylline cilostazol Acthar desmopressin octreotide Lupron Depo-Provera
medroxyprogesterone norethindrone Premarin Evra Yasmin Loestrin Kyleena Paragard levocarnitine Contrave phentermine Qsymia orlistat Xenical
disulfiram Antabuse acamprosate Campral Lucemyra Zubsolv Zicam Coricidin Dimetapp Tavist chlorpheniramine brompheniramine Naphcon Kaolin
Pepto-Bismol Nervive Naprosyn Anaprox Bayer Goody's Aspercreme capsaicin Zostrix Abreva docosanol Campho-Phenique hydroquinone azelaic
benzoyl salicylic Retin-A Tazorac Epiduo abacavir abatacept abemaciclib acarbose acetazolamide acitretin adalimumab afatinib alirocumab
aliskiren almotriptan alogliptin ambrisentan amiloride aminophylline amisulpride ampicillin anakinra apomorphine aprepitant asenapine
atazanavir atropine azacitidine aztreonam baricitinib belimumab benralizumab betaxolol bevacizumab bezafibrate bicalutamide bimatoprost
bleomycin bosentan brexpiprazole bromocriptine busulfan cabergoline calcitriol canagliflozin candesartan captopril carboplatin cariprazine
caspofungin cefaclor cefazolin cefepime cefixime cefpodoxime ceftazidime cetuximab chlorambucil chloroquine chlorothiazide cisplatin
cladribine clobazam clotiapine colesevelam colestipol crizotinib cyproheptadine cytarabine dapsone daptomycin darunavir dasatinib deferasirox
denosumab desloratadine dexlansoprazole diflunisal diphenoxylate dofetilide dolutegravir domperidone doripenem dronedarone droperidol
efavirenz eletriptan eltrombopag emtricitabine eplerenone epoetin eprosartan erlotinib ertapenem eslicarbazepine esmolol estazolam etanercept
ethambutol ethosuximide etoposide etoricoxib everolimus evolocumab felbamate felodipine fesoterodine filgrastim fingolimod flavoxate
flecainide fludrocortisone flunisolide fluorouracil fluphenazine flurazepam flurbiprofen fosinopril frovatriptan fulvestrant galcanezumab
ganciclovir gefitinib gentamicin glatiramer golimumab granisetron guselkumab halobetasol ibrutinib iloperidone imatinib imiquimod indapamide
infliximab isoniazid isradipine itraconazole ixekizumab ketoprofen labetalol lamivudine lapatinib ledipasvir lefamulin lenalidomide
levobunolol linagliptin lofexidine lomitapide loxapine lumateperone macitentan maraviroc mebendazole mefloquine megestrol melphalan
meperidine mepolizumab meprobamate meropenem methyldopa methylergonovine metolazone mexiletine midodrine molindone nadolol naratriptan
nateglinide nefazodone neomycin nilotinib nimodipine nisoldipine norepinephrine ocrelizumab ofloxacin olodaterol omalizumab osimertinib
oxandrolone paliperidone palonosetron pembrolizumab penciclovir perampanel perindopril perphenazine pimozide pindolol pirfenidone
pitavastatin pomalidomide posaconazole prasugrel praziquantel prazosin primaquine probenecid procainamide propafenone propylthiouracil
protriptyline pyrazinamide pyridostigmine quinapril quinidine raltegravir repaglinide ribavirin rifampin rifaximin riluzole rimegepant
risankizumab ritonavir rituximab roflumilast rufinamide sacubitril safinamide saxagliptin secukinumab silodosin sirolimus sofosbuvir
sorafenib sotalol streptomycin sulindac sunitinib suvorexant tasimelteon telithromycin tenofovir terbutaline teriflunomide thalidomide
theophylline thioridazine tiagabine ticlopidine tigecycline tipranavir tobramycin tofacitinib tolvaptan toremifene trandolapril triamterene
trimipramine trospium upadacitinib ursodiol ustekinumab valbenazine valganciclovir vigabatrin vincristine voriconazole zafirlukast zaleplon
zidovudine zileuton zoledronic zolmitriptan Aciphex Accupril Amerge Anusol Asacol Azulfidine Benlysta Benzedrex Betapace Bumex Caduet
Catapres Celestone Cerebyx Colcrys Corlanor Crixivan Cubicin Daypro Demerol Desoxyn Diabeta Dovonex Edarbi Eldepryl Epogen Estrace Exforge
Feldene Femara Fortamet Frova Glucotrol Glyxambi Imdur Invokana Isordil Kerendia Kombiglyze Lescol Livalo Lodine Lotensin Lotrel Lozol
Maxzide Mevacor Minipress Monopril Namzaric Neulasta Normodyne Nuedexta Onglyza Orudis Parlodel Parnate Pamelor Plendil Ponstel Prandin
Precose Procardia Prometrium Relafen Rythmol Surmontil Tekturna Tiazac Tofranil Tradjenta Tribenzor Trental Twynsta Uloric Uniretic Univasc
Vasotec Vytorin Welchol Xigduo Zaroxolyn Zebeta Zelnorm Zyflo Zyloprim
`.trim().split(/\s+/);

// Words of every day that sound like one of them.
const PLAIN = new Set("ability allegro amara amaro ambient astros augmented bacterium bangor bangui benin bingo bunion bunyan caden callers canadian capri carlos centred ciabatta claimed coalesce coleus colors colours concert concerto coriander different discover divine element eurydice ezekiel geneva gravel himalayan interview interviewer kayden keurig killers kilos lannister lenses livelier lively lovely lyrical lyrics marfan mariana marina mariner mariniere medal mirepoix mitral mixed modal model module moroni muffin murano nadal nikon nissan paternal pixel preseason pristine prowler reagan reporter saffron sales selena silas singular social solana soles squeal system termin termine thymine unusual valeria veteran victoria volume yesterday afterall alegria altron amaral amarin amborn amburn ameline ameri amerine amero ameron amery amiran amiri amison amory armaro bango bannan bannon banoun bansal behunin bennion bensel benthall benzel berberian berberich berkson bernacki beynon biernacki binegar binga binion bisceglia bohanan bohannan bohannon bohanon bohnen boksen bonavia bonica bonin bonnin bonsall brozek buonocore cadden calise callace callais callies callis caprio carden cardoen cardone carrig carrigg cecil cecile celani celano celena celestin celestine celina celis cellini cellucci celona cetec chiarella ciolino cipri cissell citic claridon colis conchita cordaro cordeiro cordero cordone corless corliss cowden cowdery cowles crestar cristo cryster cubbison culbro curless dallara davern davin debator dehaven delara delaura delauro delleri delora delorey deloria demirel dervin destin devan devane devaughn devin devine dilaura dilauro dilorio dilson dinovo diven dolson dopson duckwall easterday easterlin effron efron eisaman eiseman eisemann eiserman emeline emelyne emera emerine emison emmaline emmeline emmery emory ephron esterline excelan executone feltrax finegan finigan finnegan finnigan flegel fliegel fluegel gelineau giddens giuliani giuliano glucosamate gravell gravelle hackathorn haseman hattersley hauserman heckathorn heffron heiserman homerun huseman ingrassia iseman ivester juliano julina kaden kalas kallis kallus kalous karbassioun kaydon kaypro kellis kikkoman kilcrease kohles koolhaas koranda krista kristie kristy kulas kulis landess landis lantis lantos laporta larocca larocco lavallee lavalley lavely levalley levasseur lintas littrell livesay livesey livezey lopata lovallo lunetta lupita luttrell luttrull madel madelle madewell madill madole madril madron maidel mailloux maiorana maiorano maiorino maksoud malinda mangieri marano mareno mariani marianna mariano marineau marini marino maroney maroni marooney marriner massicotte maxed medel medil melander melantha melinda meroney methazine mirenda modell molander molenda molex mongstad morano moreno morfin morini morino moroney morphing mottram murfin nadel nadell nason natick nedel neeson neisen nessen newson nicen nicolette nidal niesen nissen nissin nolanda norcen nordahl nordell normandie nortek nusen nylander ohmura omara omary omeara omori operan orabel orogil oshaughnessy pamela pamella pamperin pamplin parmelee partida partido pomerleau prasek prazak presstek priola prioleau priolo prisco probursa procordia prohaska proler propionic prosek proskauer prusak pruski prussak pumilia ragain ragan raglin ragon ragone ratieni regan reitano reloads repetti repetto retana reveron riggan rippetoe ritenour rittenour rogan rotunno ruperta sabato saffran safran salas salaz salhany salis sallas salles sallis salois sarles sarlos savala savely saxena sedita selas seles selina sellars senecal servello sevilla siddhartha sidewater sidoti simental simonet sinclair sirles sissel sitek sobota sobotta solano solarz solis soliz sollars sonex sontag sotak soules sovran surles szafran tammen tarman tayman thiamin thieman thiemann thoman thomann thommen thorman thuman thumann thurman thurmon tieman tiemann timan tooman trivedi tuman turman uemura ultramar underhill unikom unosom uzelac valeriano vandalen varlam vitarine voisine vossen welchel whelchel xylina xylona yomiuri yucatan zampino zavala zeleny zelina zellars zelos zentec zerlina zientek zitek zollars zumpano methicone".split(" "));
// "A zempic" is Ozempic, and "a million" is no Humulin.
const WITH_A = new Set("ability acetaminophen adderall allegro alprazolam amara amaro ambient amoxicillin astros ativan augmented bacterium bangor bangui benin bingo brains bravo bronze browns bunion bunyan caden callers canadian capri carlos carton cartoon catan celiac centred ciabatta ciaran claimed coalesce coleus colors colours concert concerto coriander cotton crazy cubes curtain different discover divine element epipen eurydice ezekiel frown geneva gravel himalayan hydrocortisone ibuprofen interview interviewer kayden ketone keurig killers kilos kitten lannister lenses leve livelier lively lovely lyrical lyrics madame malone marfan mari maria mariana marin marina mariner mariniere maroon marry mary matrix medal medium meera melon merge merry milan million mirepoix mirin miro mirror mitral mixed modal model modem module moral morel moro moroni morrow muffin mural murano nadal newsom nikon nissan oxycodone oxycontin paren parton paternal pattern pixel poutine preseason pristine prowler putin python radius raiders readers reagan receipt recent redis reduce reporter rhodes riders rides rigel saffron sales saran sauron selena sermon silas simone singular social solana soles someone soren squeal stallion steady stolen stollen strays stress strudel studio study sturdy suffix syrian system termin termine tesla thymine unusual valeria vanity vanuatu veteran victoria vidiot vista volume yesterday".split(" "));
// What she writes for some of them again and again, and what nobody means in a question about medicine.
const AGAIN = new Map(Object.entries({"some methicone": "simethicone", "roll aids": "Rolaids", "vapor up": "VapoRub", "pedi light": "Pedialyte", "max salt": "Maxalt", "next planon": "Nexplanon", "true lucity": "Trulicity", "mirror packs": "Mirapex", "perka set": "Percocet", "salim pass": "Salonpas", "neil sporean": "Neosporin", "a bilefi": "Abilify", "mount jaro": "Mounjaro", "or a gel": "Orajel", "revo dopa": "levodopa", "zertech": "Zyrtec", "zirtech": "Zyrtec", "zanax": "Xanax", "zanex": "Xanax", "xanex": "Xanax", "adavan": "Ativan", "zoloff": "Zoloft", "zolof": "Zoloft", "soloft": "Zoloft", "eliquist": "Eliquis", "eliquists": "Eliquis", "eloquis": "Eliquis", "latuta": "Latuda", "zantak": "Zantac", "motren": "Motrin", "mobik": "Mobic", "norko": "Norco", "aleave": "Aleve", "z-pack": "Z-Pak", "z-pac": "Z-Pak", "zpack": "Z-Pak", "z pack": "Z-Pak", "z pac": "Z-Pak", "paxle": "Paxil", "vibance": "Vyvanse", "bivance": "Vyvanse", "senacop": "Senokot", "lomoto": "Lomotil", "salam pass": "Salonpas"}));
/** Words of every day that nobody takes: only right behind "take my" and at the end of it. */
const TAKEN = { singular: "Singulair", allegro: "Allegra", ambient: "Ambien", concerto: "Concerta", motoring: "Motrin", buffering: "Bufferin" };
const bare = text => text.toLowerCase().replace(/[^a-z]/g, "");
/** How it sounds: every vowel alike, an r only before a vowel, one letter for one sound. */
const sound = text => bare(text).replace(/^x/, "z").replace(/x/g, "ks").replace(/ph/g, "f").replace(/gh(?!t)/g, "").replace(/tion|sion|cian/g, "Sn").replace(/sch|sh|tch|ch/g, "S").replace(/ck/g, "k").replace(/qu/g, "kw").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k").replace(/g(?=[eiy])|j/g, "J").replace(/z/g, "s")
  .replace(/h/g, "").replace(/(?<=[aeiou])w|(?<=[aeiouy])y|e$/g, "").replace(/w/g, "W").replace(/r(?![aeiouy])/g, "").replace(/[aeiouy]+/g, "a").replace(/(.)\1+/g, "$1").replace(/(?<=n)t(?=[JS])/g, "");
/** And what is easily taken for one another: d and t, b and p, v and f, m and n, g and k. */
const rough = key => key.replace(/d/g, "t").replace(/b/g, "p").replace(/v/g, "f").replace(/m/g, "n").replace(/g/g, "k").replace(/J/g, "S").replace(/(.)\1+/g, "$1");
/** How many letters are other ones. */
function apart(a, b) { let row = [...b, ""].map((_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; }
const NEAR = .26;
let lists = null;
function read() {
  const known = new Map([...NAMES, ...RARE].map(name => [bare(name), name])), exact = new Map(), near = new Map(), put = (map, key, name) => map.set(key, map.has(key) ? null : name);
  for (const name of [...NAMES, ...RARE]) { const key = sound(name); put(exact, key, name); put(near, rough(key), name); }
  return lists = { known, exact, near, rare: new Set(RARE) };
}
/** The medicine that `heard` is, or null. */
function medicine(heard, alone) {
  const word = bare(heard), { known, exact, near, rare } = lists ?? read(); if (word.length < 4 || PLAIN.has(word)) return null;
  if (known.has(word)) return /[- ]/.test(heard) && heard.toLowerCase() !== known.get(word).toLowerCase() ? known.get(word) : null;
  if (word.endsWith("s") && known.has(word.slice(0, -1))) return null;
  const key = sound(word), same = exact.get(key); if (exact.has(key)) return same && key.length > (rare.has(same) ? 5 : 4) ? same : null;
  // "Cumulog" is Humalog, and Kenalog is another medicine: here the letters have a say too.
  if (!alone) return null; const own = rough(key), like = near.get(own); if (near.has(own)) return like && !rare.has(like) && own.length > 5 && apart(word, bare(like)) <= word.length / 2 ? like : null;
  // One sound more, less or other ("Waffrin", "Paxilovid"), hardly another letter, and no other medicine anywhere near.
  if (own.length < 6) return null; let best = null, least = 99, next = 99;
  for (const [other, name] of near) { if (!name || other[0] !== own[0] || Math.abs(other.length - own.length) > 2) continue; const far = apart(word, bare(name)) + (apart(own, other) > 1 ? 1 : 0); if (far < least) { next = least; least = far; best = name; } else if (far < next) next = far; }
  return best && !rare.has(best) && least <= Math.min(3, word.length * NEAR) && next - least > 1 && apart(own, rough(sound(best))) < 2 ? best : null;
}
const ABOUT = /\b(?:how (?:much|many|often)|tak(?:e|es|ing|en)|took|dos(?:e|es|age|ing)|side effects?|mg|milligrams?|pills?|tablets?|capsules?|medicines?|medications?|meds|prescri\w+|pharmac\w+|refills?|allergic|mix(?:ed|ing)?|doctor|gave|give (?:him|her|them|my|the)|ran out of|inject\w*|drops|overdos\w+|skipped|missed|generic|interact\w*|(?:start|stopp|switch)ed|(?:what|how) (?:is|are|does|do) (?:[a-z-]+ ){1,3}(?:for|used for|work|do|treat))\b/i;
// In front of two or three words that are one name: "take Mount Jaro", "my well butrin". She writes what she takes for a name with
// a capital letter; "tired all the time" must not become Toradol.
const SLOT = /^(?:take|takes|taking|taken|took|my|his|her|their|much|many|of|with|and|or|on|some|than|mg|milligrams|skipped|missed)$/i, END = /^(?:with|and|or|for|today|tonight|this|can|should|is|at|every|in|on|when|if|before|after|a|the|now|yet|safe|last|twice|once|again|together)$/i;
const TALK = /\b(?:tak(?:e|es|ing|en)|took|my|his|her|their|our|your|of|with|and|is|are|was|were|be|i|i'm|you|he|she|we|they|it|not|have|has|had|do|does|did|this|that|when|then|if|no|yes|on|in|at|to|for|from)\b/i;
/** What was heard, with the names of medicines as they are written. */
export function putMedicines(text) {
  const said = String(text ?? ""); if (said.length > 400 || !ABOUT.test(said)) return said;
  const parts = said.split(/([^A-Za-z'-]+)/); // words at 0, 2, 4 and what stands between them
  for (let i = 0; i < parts.length; i += 2) {
    if (!parts[i] || parts[i].includes("'")) continue; const again = AGAIN.get(parts[i].toLowerCase()); if (again) { parts[i] = again; continue; }
    const one = () => { const name = medicine(parts[i], !parts[i].includes("-")); if (name) parts[i] = name; };
    if (!i || !SLOT.test(parts[i - 2]) || /^(?:and|or|is|it)$/i.test(parts[i])) { one(); continue; }
    const odd = Object.hasOwn(TAKEN, parts[i].toLowerCase()) && /^(?:tak(?:e|es|ing|en)|took|my|much)$/i.test(parts[i - 2]) && (parts[i + 1] !== " " || END.test(parts[i + 2])) ? TAKEN[parts[i].toLowerCase()] : ""; if (odd) { parts[i] = odd; continue; }
    let joined = false;
    for (const n of [3, 2]) {
      const end = i + 2 * (n - 1); if (!i || end >= parts.length || !parts[end] || parts.slice(i + 1, end).some((gap, at) => at % 2 === 0 && gap !== " ") || parts[end + 2] && parts[end + 1] === " " && !END.test(parts[end + 2])) continue;
      const words = parts.slice(i, end + 1).join(""); if (!(sound(words).length > 8 && (lists ?? read()).exact.get(sound(words))) && (TALK.test(words) || !/^\p{Lu}/u.test(words) && !(n === 2 && /^an?$/i.test(parts[i]) && !WITH_A.has(parts[end].toLowerCase())) && !(lists ?? read()).known.has(bare(words)) && !AGAIN.has(words.toLowerCase()))) continue;
      const name = AGAIN.get(words.toLowerCase()) ?? medicine(words, false); if (!name) continue;
      parts.splice(i, end - i + 1, name); joined = true; break;
    }
    if (!joined) one();
  }
  return parts.join("");
}
