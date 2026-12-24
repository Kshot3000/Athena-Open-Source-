/**
 * COURSES-1: the phrases of the language courses. Tried first: the 4B wrote
 * stiff and wrong ones ("la carne que elijo es el salmón"), so these are kept
 * here as written, and their questions are made from them without a model.
 * Six for each lesson, in the order of PHRASE_LESSONS: "phrase~how to say it".
 * The spelling is for an English reader, capitals where the voice is stronger.
 */
export const PHRASE_LESSONS = Object.freeze(["Saying hello and goodbye", "Please, thank you and sorry", "Saying who you are", "Numbers", "Ordering food and drink", "Asking the way", "Times and days", "Family and friends", "Shopping", "At the hotel", "When you do not understand", "Getting help"]);
export const MEANINGS = Object.freeze(`Hello|Good morning|Good evening|Goodbye|See you tomorrow|How are you?
Please|Thank you|You're welcome|Excuse me|I'm sorry|No problem
My name is Anna|What is your name?|Nice to meet you|I am from Canada|Where are you from?|I am learning
One|Two|Three|Five|Ten|A hundred
A coffee, please|Water, please|The menu, please|I am a vegetarian|It is delicious|The bill, please
Where is the station?|Where is the toilet?|On the left|On the right|Straight ahead|Is it far?
What time is it?|Today|Tomorrow|Yesterday|Monday|At eight o'clock
My mother|My father|My brother|My sister|This is my friend|Do you have children?
How much is it?|It is too expensive|I would like this|Do you take cards?|I am just looking|Do you have a bigger one?
I have a reservation|A room for two|For one night|Where is my room?|What is the Wi-Fi password?|When is breakfast?
I don't understand|Do you speak English?|More slowly, please|Can you repeat that?|What does that mean?|I only speak a little
Help!|I need a doctor|Call the police|I am lost|It hurts here|I have lost my passport`.split("\n").map(row => Object.freeze(row.split("|"))));

const TABLE = {
  es: `Hola~OH-lah|Buenos días~BWEH-nohs DEE-ahs|Buenas noches~BWEH-nahs NOH-chehs|Adiós~ah-DYOHS|Hasta mañana~AHS-tah mah-NYAH-nah|¿Cómo estás?~KOH-moh ehs-TAHS
Por favor~pohr fah-BOHR|Gracias~GRAH-syahs|De nada~deh NAH-dah|Disculpe~dees-KOOL-peh|Lo siento~loh SYEHN-toh|No hay problema~noh eye proh-BLEH-mah
Me llamo Anna~meh YAH-moh AH-nah|¿Cómo te llamas?~KOH-moh teh YAH-mahs|Mucho gusto~MOO-choh GOOS-toh|Soy de Canadá~soy deh kah-nah-DAH|¿De dónde eres?~deh DOHN-deh EH-rehs|Estoy aprendiendo~ehs-TOY ah-prehn-DYEHN-doh
Uno~OO-noh|Dos~dohs|Tres~trehs|Cinco~SEEN-koh|Diez~dyehs|Cien~syehn
Un café, por favor~oon kah-FEH pohr fah-BOHR|Agua, por favor~AH-gwah pohr fah-BOHR|La carta, por favor~lah KAHR-tah pohr fah-BOHR|Soy vegetariana~soy beh-heh-tah-RYAH-nah|Está delicioso~ehs-TAH deh-lee-SYOH-soh|La cuenta, por favor~lah KWEHN-tah pohr fah-BOHR
¿Dónde está la estación?~DOHN-deh ehs-TAH lah ehs-tah-SYOHN|¿Dónde está el baño?~DOHN-deh ehs-TAH ehl BAH-nyoh|A la izquierda~ah lah ees-KYEHR-dah|A la derecha~ah lah deh-REH-chah|Todo recto~TOH-doh REHK-toh|¿Está lejos?~ehs-TAH LEH-hohs
¿Qué hora es?~keh OH-rah ehs|Hoy~oy|Mañana~mah-NYAH-nah|Ayer~ah-YEHR|Lunes~LOO-nehs|A las ocho~ah lahs OH-choh
Mi madre~mee MAH-dreh|Mi padre~mee PAH-dreh|Mi hermano~mee ehr-MAH-noh|Mi hermana~mee ehr-MAH-nah|Este es mi amigo~EHS-teh ehs mee ah-MEE-goh|¿Tienes hijos?~TYEH-nehs EE-hohs
¿Cuánto cuesta?~KWAHN-toh KWEHS-tah|Es demasiado caro~ehs deh-mah-SYAH-doh KAH-roh|Quisiera este~kee-SYEH-rah EHS-teh|¿Aceptan tarjeta?~ah-SEHP-tahn tahr-HEH-tah|Solo estoy mirando~SOH-loh ehs-TOY mee-RAHN-doh|¿Tiene uno más grande?~TYEH-neh OO-noh mahs GRAHN-deh
Tengo una reserva~TEHN-goh OO-nah reh-SEHR-bah|Una habitación para dos~OO-nah ah-bee-tah-SYOHN PAH-rah dohs|Para una noche~PAH-rah OO-nah NOH-cheh|¿Dónde está mi habitación?~DOHN-deh ehs-TAH mee ah-bee-tah-SYOHN|¿Cuál es la contraseña del wifi?~kwahl ehs lah kohn-trah-SEH-nyah dehl WEE-fee|¿A qué hora es el desayuno?~ah keh OH-rah ehs ehl deh-sah-YOO-noh
No entiendo~noh ehn-TYEHN-doh|¿Habla inglés?~AH-blah een-GLEHS|Más despacio, por favor~mahs dehs-PAH-syoh pohr fah-BOHR|¿Puede repetirlo?~PWEH-deh reh-peh-TEER-loh|¿Qué significa eso?~keh seeg-nee-FEE-kah EH-soh|Solo hablo un poco~SOH-loh AH-bloh oon POH-koh
¡Ayuda!~ah-YOO-dah|Necesito un médico~neh-seh-SEE-toh oon MEH-dee-koh|Llame a la policía~YAH-meh ah lah poh-lee-SEE-ah|Me he perdido~meh eh pehr-DEE-doh|Me duele aquí~meh DWEH-leh ah-KEE|He perdido mi pasaporte~eh pehr-DEE-doh mee pah-sah-POHR-teh`,
  fr: `Bonjour~bohn-ZHOOR|Bonjour, bonne matinée~bohn-ZHOOR bun mah-tee-NAY|Bonsoir~bohn-SWAHR|Au revoir~oh ruh-VWAHR|À demain~ah duh-MAN|Comment ça va ?~koh-mahn sah VAH
S'il vous plaît~seel voo PLEH|Merci~mehr-SEE|De rien~duh RYAN|Excusez-moi~ehk-skoo-zay MWAH|Je suis désolée~zhuh swee day-zoh-LAY|Pas de problème~pah duh proh-BLEHM
Je m'appelle Anna~zhuh mah-PEHL ah-NAH|Comment vous appelez-vous ?~koh-mahn voo zah-play VOO|Enchanté~ahn-shahn-TAY|Je viens du Canada~zhuh vyan doo kah-nah-DAH|D'où venez-vous ?~doo vuh-nay VOO|J'apprends~zhah-PRAHN
Un~uhn|Deux~duh|Trois~twah|Cinq~sank|Dix~deess|Cent~sahn
Un café, s'il vous plaît~uhn kah-FAY seel voo PLEH|De l'eau, s'il vous plaît~duh LOH seel voo PLEH|La carte, s'il vous plaît~lah KAHRT seel voo PLEH|Je suis végétarienne~zhuh swee vay-zhay-tah-RYEHN|C'est délicieux~seh day-lee-SYUH|L'addition, s'il vous plaît~lah-dee-SYOHN seel voo PLEH
Où est la gare ?~oo eh lah GAHR|Où sont les toilettes ?~oo sohn lay twah-LEHT|À gauche~ah GOHSH|À droite~ah DRWAHT|Tout droit~too DRWAH|C'est loin ?~seh LWAN
Quelle heure est-il ?~kehl uhr eh-TEEL|Aujourd'hui~oh-zhoor-DWEE|Demain~duh-MAN|Hier~YEHR|Lundi~luhn-DEE|À huit heures~ah weet UHR
Ma mère~mah MEHR|Mon père~mohn PEHR|Mon frère~mohn FREHR|Ma sœur~mah SUHR|C'est mon ami~seh mohn nah-MEE|Vous avez des enfants ?~voo zah-vay day zahn-FAHN
C'est combien ?~seh kohn-BYAN|C'est trop cher~seh troh SHEHR|Je voudrais ceci~zhuh voo-DREH suh-SEE|Vous prenez la carte ?~voo pruh-nay lah KAHRT|Je regarde seulement~zhuh ruh-GAHRD suhl-MAHN|Vous en avez un plus grand ?~voo zahn nah-vay uhn ploo GRAHN
J'ai une réservation~zhay oon ray-zehr-vah-SYOHN|Une chambre pour deux~oon SHAHN-bruh poor DUH|Pour une nuit~poor oon NWEE|Où est ma chambre ?~oo eh mah SHAHN-bruh|Quel est le mot de passe du wifi ?~kehl eh luh moh duh PAHSS doo wee-FEE|À quelle heure est le petit déjeuner ?~ah kehl UHR eh luh puh-tee day-zhuh-NAY
Je ne comprends pas~zhuh nuh kohn-prahn PAH|Parlez-vous anglais ?~pahr-lay voo ahn-GLEH|Plus lentement, s'il vous plaît~ploo lahnt-MAHN seel voo PLEH|Pouvez-vous répéter ?~poo-vay voo ray-pay-TAY|Qu'est-ce que ça veut dire ?~kehs kuh sah vuh DEER|Je parle seulement un peu~zhuh PAHRL suhl-mahn uhn PUH
Au secours !~oh suh-KOOR|J'ai besoin d'un médecin~zhay buh-ZWAN duhn mayd-SAN|Appelez la police~ah-play lah poh-LEESS|Je suis perdue~zhuh swee pehr-DOO|J'ai mal ici~zhay mahl ee-SEE|J'ai perdu mon passeport~zhay pehr-DOO mohn pahss-POHR`,
  it: `Ciao~chow|Buongiorno~bwohn-JOHR-noh|Buonasera~bwoh-nah-SEH-rah|Arrivederci~ah-ree-veh-DEHR-chee|A domani~ah doh-MAH-nee|Come stai?~KOH-meh STY
Per favore~pehr fah-VOH-reh|Grazie~GRAH-tsyeh|Prego~PREH-goh|Mi scusi~mee SKOO-zee|Mi dispiace~mee dee-SPYAH-cheh|Nessun problema~nehs-SOON proh-BLEH-mah
Mi chiamo Anna~mee KYAH-moh AH-nah|Come ti chiami?~KOH-meh tee KYAH-mee|Piacere~pyah-CHEH-reh|Vengo dal Canada~VEHN-goh dahl KAH-nah-dah|Di dove sei?~dee DOH-veh say|Sto imparando~stoh eem-pah-RAHN-doh
Uno~OO-noh|Due~DOO-eh|Tre~treh|Cinque~CHEEN-kweh|Dieci~DYEH-chee|Cento~CHEHN-toh
Un caffè, per favore~oon kahf-FEH pehr fah-VOH-reh|Acqua, per favore~AHK-kwah pehr fah-VOH-reh|Il menù, per favore~eel meh-NOO pehr fah-VOH-reh|Sono vegetariana~SOH-noh veh-jeh-tah-RYAH-nah|È delizioso~eh deh-lee-TSYOH-zoh|Il conto, per favore~eel KOHN-toh pehr fah-VOH-reh
Dov'è la stazione?~doh-VEH lah stah-TSYOH-neh|Dov'è il bagno?~doh-VEH eel BAH-nyoh|A sinistra~ah see-NEE-strah|A destra~ah DEH-strah|Sempre dritto~SEHM-preh DREET-toh|È lontano?~eh lohn-TAH-noh
Che ore sono?~keh OH-reh SOH-noh|Oggi~OHD-jee|Domani~doh-MAH-nee|Ieri~YEH-ree|Lunedì~loo-neh-DEE|Alle otto~AHL-leh OHT-toh
Mia madre~MEE-ah MAH-dreh|Mio padre~MEE-oh PAH-dreh|Mio fratello~MEE-oh frah-TEHL-loh|Mia sorella~MEE-ah soh-REHL-lah|Questo è il mio amico~KWEH-stoh eh eel MEE-oh ah-MEE-koh|Hai figli?~eye FEE-lyee
Quanto costa?~KWAHN-toh KOH-stah|È troppo caro~eh TROHP-poh KAH-roh|Vorrei questo~vohr-RAY KWEH-stoh|Accettate carte?~ah-cheht-TAH-teh KAHR-teh|Sto solo guardando~stoh SOH-loh gwahr-DAHN-doh|Ne avete uno più grande?~neh ah-VEH-teh OO-noh pyoo GRAHN-deh
Ho una prenotazione~oh OO-nah preh-noh-tah-TSYOH-neh|Una camera per due~OO-nah KAH-meh-rah pehr DOO-eh|Per una notte~pehr OO-nah NOHT-teh|Dov'è la mia camera?~doh-VEH lah MEE-ah KAH-meh-rah|Qual è la password del Wi-Fi?~kwahl EH lah PAHSS-wohrd dehl wy-fy|A che ora è la colazione?~ah keh OH-rah eh lah koh-lah-TSYOH-neh
Non capisco~nohn kah-PEE-skoh|Parla inglese?~PAHR-lah een-GLEH-zeh|Più lentamente, per favore~pyoo lehn-tah-MEHN-teh pehr fah-VOH-reh|Può ripetere?~pwoh ree-PEH-teh-reh|Che cosa significa?~keh KOH-zah see-NYEE-fee-kah|Parlo solo un po'~PAHR-loh SOH-loh oon POH
Aiuto!~ah-YOO-toh|Ho bisogno di un medico~oh bee-ZOH-nyoh dee oon MEH-dee-koh|Chiami la polizia~KYAH-mee lah poh-lee-TSEE-ah|Mi sono persa~mee SOH-noh PEHR-sah|Mi fa male qui~mee fah MAH-leh kwee|Ho perso il passaporto~oh PEHR-soh eel pahs-sah-POHR-toh`,
  pt: `Olá~oh-LAH|Bom dia~bohn JEE-ah|Boa noite~BOH-ah NOY-chee|Tchau~chow|Até amanhã~ah-TEH ah-mah-NYAHN|Como vai?~KOH-moo VY
Por favor~pohr fah-VOHR|Obrigada~oh-bree-GAH-dah|De nada~jee NAH-dah|Com licença~kohn lee-SEHN-sah|Desculpe~jee-SKOOL-pee|Sem problema~sayn proh-BLEH-mah
Meu nome é Anna~MEH-oo NOH-mee eh AH-nah|Qual é o seu nome?~kwow eh oo SEH-oo NOH-mee|Prazer~prah-ZEHR|Eu sou do Canadá~EH-oo soh doo kah-nah-DAH|De onde você é?~jee OHN-jee voh-SEH eh|Estou aprendendo~ees-TOH ah-prehn-DEHN-doo
Um~oon|Dois~doys|Três~trehs|Cinco~SEEN-koo|Dez~dehs|Cem~sayn
Um café, por favor~oon kah-FEH pohr fah-VOHR|Água, por favor~AH-gwah pohr fah-VOHR|O cardápio, por favor~oo kahr-DAH-pyoo pohr fah-VOHR|Sou vegetariana~soh veh-zheh-tah-RYAH-nah|Está delicioso~ees-TAH deh-lee-SYOH-zoo|A conta, por favor~ah KOHN-tah pohr fah-VOHR
Onde fica a estação?~OHN-jee FEE-kah ah ees-tah-SOWN|Onde fica o banheiro?~OHN-jee FEE-kah oo bah-NYAY-roo|À esquerda~ah ees-KEHR-dah|À direita~ah jee-RAY-tah|Em frente~ayn FREHN-chee|É longe?~eh LOHN-zhee
Que horas são?~kee OH-rahs SOWN|Hoje~OH-zhee|Amanhã~ah-mah-NYAHN|Ontem~OHN-tayn|Segunda-feira~seh-GOON-dah FAY-rah|Às oito horas~ahs OY-too OH-rahs
Minha mãe~MEE-nyah MYN|Meu pai~MEH-oo PY|Meu irmão~MEH-oo eer-MOWN|Minha irmã~MEE-nyah eer-MAHN|Este é meu amigo~EHS-chee eh MEH-oo ah-MEE-goo|Você tem filhos?~voh-SEH tayn FEE-lyoos
Quanto custa?~KWAHN-too KOOS-tah|É muito caro~eh MWEEN-too KAH-roo|Eu queria este~EH-oo keh-REE-ah EHS-chee|Aceita cartão?~ah-SAY-tah kahr-TOWN|Só estou olhando~soh ees-TOH oh-LYAHN-doo|Tem um maior?~tayn oon my-OHR
Tenho uma reserva~TEH-nyoo OO-mah heh-ZEHR-vah|Um quarto para dois~oon KWAHR-too PAH-rah doys|Por uma noite~pohr OO-mah NOY-chee|Onde fica o meu quarto?~OHN-jee FEE-kah oo MEH-oo KWAHR-too|Qual é a senha do Wi-Fi?~kwow eh ah SEH-nyah doo wy-fy|A que horas é o café da manhã?~ah kee OH-rahs eh oo kah-FEH dah mah-NYAHN
Não entendo~nown ehn-TEHN-doo|Você fala inglês?~voh-SEH FAH-lah een-GLEHS|Mais devagar, por favor~mys jee-vah-GAHR pohr fah-VOHR|Pode repetir?~POH-jee heh-peh-CHEER|O que isso significa?~oo kee EE-soo seeg-nee-FEE-kah|Só falo um pouco~soh FAH-loo oon POH-koo
Socorro!~soh-KOH-hoo|Preciso de um médico~preh-SEE-zoo jee oon MEH-jee-koo|Chame a polícia~SHAH-mee ah poh-LEE-syah|Estou perdida~ees-TOH pehr-JEE-dah|Dói aqui~doy ah-KEE|Perdi meu passaporte~pehr-JEE MEH-oo pah-sah-POHR-chee`,
  de: `Hallo~HAH-loh|Guten Morgen~GOO-ten MOR-gen|Guten Abend~GOO-ten AH-bent|Auf Wiedersehen~owf VEE-der-zay-en|Bis morgen~biss MOR-gen|Wie geht es dir?~vee GAYT es deer
Bitte~BIT-tuh|Danke~DAHN-kuh|Gern geschehen~GAIRN guh-SHAY-en|Entschuldigung~ent-SHOOL-dee-goong|Es tut mir leid~es toot meer LITE|Kein Problem~kine pro-BLAYM
Ich heiße Anna~ikh HY-suh AH-nah|Wie heißt du?~vee HYST doo|Freut mich~FROYT mikh|Ich komme aus Kanada~ikh KOM-muh owss KAH-nah-dah|Woher kommst du?~voh-HAIR komst doo|Ich lerne gerade~ikh LAIR-nuh guh-RAH-duh
Eins~ines|Zwei~tsvy|Drei~dry|Fünf~fewnf|Zehn~tsayn|Hundert~HOON-dert
Einen Kaffee, bitte~EYE-nen KAH-fay BIT-tuh|Wasser, bitte~VAH-ser BIT-tuh|Die Speisekarte, bitte~dee SHPY-zuh-kar-tuh BIT-tuh|Ich bin Vegetarierin~ikh bin veh-geh-TAH-ree-er-in|Es ist köstlich~es ist KERST-likh|Die Rechnung, bitte~dee REKH-noong BIT-tuh
Wo ist der Bahnhof?~voh ist dair BAHN-hohf|Wo ist die Toilette?~voh ist dee twah-LET-tuh|Links~links|Rechts~rekhts|Geradeaus~guh-rah-duh-OWSS|Ist es weit?~ist es VITE
Wie spät ist es?~vee SHPAYT ist es|Heute~HOY-tuh|Morgen~MOR-gen|Gestern~GES-tern|Montag~MOHN-tahk|Um acht Uhr~oom AHKHT oor
Meine Mutter~MY-nuh MOOT-ter|Mein Vater~mine FAH-ter|Mein Bruder~mine BROO-der|Meine Schwester~MY-nuh SHVES-ter|Das ist mein Freund~dahss ist mine FROYNT|Hast du Kinder?~hahst doo KIN-der
Was kostet das?~vahss KOS-tet dahss|Es ist zu teuer~es ist tsoo TOY-er|Ich möchte das hier~ikh MERKH-tuh dahss heer|Nehmen Sie Karten?~NAY-men zee KAR-ten|Ich schaue nur~ikh SHOW-uh noor|Haben Sie das größer?~HAH-ben zee dahss GRUR-ser
Ich habe eine Reservierung~ikh HAH-buh EYE-nuh reh-zer-VEE-roong|Ein Zimmer für zwei~ine TSIM-mer fewr TSVY|Für eine Nacht~fewr EYE-nuh NAHKHT|Wo ist mein Zimmer?~voh ist mine TSIM-mer|Wie ist das WLAN-Passwort?~vee ist dahss VAY-lahn-pahss-vort|Wann gibt es Frühstück?~vahn gipt es FREW-shtewk
Ich verstehe nicht~ikh fer-SHTAY-uh nikht|Sprechen Sie Englisch?~SHPREH-khen zee ENG-lish|Langsamer, bitte~LAHNG-zah-mer BIT-tuh|Können Sie das wiederholen?~KER-nen zee dahss vee-der-HOH-len|Was bedeutet das?~vahss buh-DOY-tet dahss|Ich spreche nur ein bisschen~ikh SHPREH-khuh noor ine BISS-khen
Hilfe!~HIL-fuh|Ich brauche einen Arzt~ikh BROW-khuh EYE-nen ARTST|Rufen Sie die Polizei~ROO-fen zee dee poh-lee-TSY|Ich habe mich verlaufen~ikh HAH-buh mikh fer-LOW-fen|Es tut hier weh~es toot heer VAY|Ich habe meinen Pass verloren~ikh HAH-buh MY-nen PAHSS fer-LOH-ren`,
  nl: `Hallo~HAH-loh|Goedemorgen~khoo-duh-MOR-khun|Goedenavond~khoo-dun-AH-vont|Tot ziens~tot ZEENS|Tot morgen~tot MOR-khun|Hoe gaat het?~hoo KHAHT ut
Alstublieft~ahl-stew-BLEEFT|Dank je wel~dahnk yuh VEL|Graag gedaan~KHRAHKH khuh-DAHN|Pardon~par-DON|Het spijt me~ut SPITE muh|Geen probleem~khayn pro-BLAYM
Ik heet Anna~ik HAYT AH-nah|Hoe heet je?~hoo HAYT yuh|Aangenaam~AHN-khuh-nahm|Ik kom uit Canada~ik kom owt KAH-nah-dah|Waar kom je vandaan?~vahr kom yuh vahn-DAHN|Ik ben aan het leren~ik ben ahn ut LAY-run
Een~ayn|Twee~tvay|Drie~dree|Vijf~fife|Tien~teen|Honderd~HON-durt
Een koffie, alstublieft~un KOF-fee ahl-stew-BLEEFT|Water, alstublieft~VAH-tur ahl-stew-BLEEFT|De menukaart, alstublieft~duh muh-NEW-kahrt ahl-stew-BLEEFT|Ik ben vegetariër~ik ben vay-khuh-TAH-ree-ur|Het is heerlijk~ut iss HAYR-luk|De rekening, alstublieft~duh RAY-kuh-ning ahl-stew-BLEEFT
Waar is het station?~vahr iss ut stah-SHON|Waar is de wc?~vahr iss duh vay-SAY|Links~links|Rechts~rekhts|Rechtdoor~rekht-DOHR|Is het ver?~iss ut VER
Hoe laat is het?~hoo LAHT iss ut|Vandaag~vahn-DAHKH|Morgen~MOR-khun|Gisteren~KHIS-tuh-run|Maandag~MAHN-dahkh|Om acht uur~om AHKHT ewr
Mijn moeder~mun MOO-dur|Mijn vader~mun VAH-dur|Mijn broer~mun BROOR|Mijn zus~mun ZUSS|Dit is mijn vriend~dit iss mun VREENT|Heb je kinderen?~hep yuh KIN-duh-run
Hoeveel kost het?~hoo-VAYL KOST ut|Het is te duur~ut iss tuh DEWR|Ik wil graag deze~ik vil KHRAHKH DAY-zuh|Kan ik met de kaart betalen?~kahn ik met duh KAHRT buh-TAH-lun|Ik kijk alleen even~ik KIKE ah-LAYN AY-vun|Heeft u een grotere?~hayft ew un KHROH-tuh-ruh
Ik heb een reservering~ik hep un ray-zur-VAY-ring|Een kamer voor twee~un KAH-mur fohr TVAY|Voor één nacht~fohr AYN nahkht|Waar is mijn kamer?~vahr iss mun KAH-mur|Wat is het wifi-wachtwoord?~vaht iss ut WEE-fee VAHKHT-vohrt|Hoe laat is het ontbijt?~hoo LAHT iss ut ont-BITE
Ik begrijp het niet~ik buh-KHRIPE ut neet|Spreekt u Engels?~spraykt ew ENG-uls|Langzamer, alstublieft~LAHNG-zah-mur ahl-stew-BLEEFT|Kunt u dat herhalen?~kunt ew daht her-HAH-lun|Wat betekent dat?~vaht buh-TAY-kunt daht|Ik spreek maar een beetje~ik SPRAYK mahr un BAY-chuh
Help!~help|Ik heb een dokter nodig~ik hep un DOK-tur NOH-dukh|Bel de politie~bel duh poh-LEET-see|Ik ben verdwaald~ik ben fur-DVAHLT|Het doet hier pijn~ut doot heer PINE|Ik ben mijn paspoort kwijt~ik ben mun PAHSS-pohrt KVITE`,
  ja: `こんにちは~kohn-nee-chee-wah|おはようございます~oh-hah-yoh goh-zah-ee-mahss|こんばんは~kohn-bahn-wah|さようなら~sah-yoh-nah-rah|また明日~mah-tah ah-shtah|お元気ですか？~oh-gen-kee dess kah
お願いします~oh-neh-gah-ee shee-mahss|ありがとうございます~ah-ree-gah-toh goh-zah-ee-mahss|どういたしまして~doh ee-tah-shee-mahsh-teh|すみません~soo-mee-mah-sen|ごめんなさい~goh-men-nah-sah-ee|大丈夫です~dah-ee-joh-boo dess
アンナです~ahn-nah dess|お名前は何ですか？~oh-nah-mah-eh wah nahn dess kah|はじめまして~hah-jee-meh-mahsh-teh|カナダから来ました~kah-nah-dah kah-rah kee-mahsh-tah|どちらから来ましたか？~doh-chee-rah kah-rah kee-mahsh-tah kah|勉強しています~ben-kyoh shteh ee-mahss
一~ee-chee|二~nee|三~sahn|五~goh|十~joo|百~hyah-koo
コーヒーをお願いします~koh-hee oh oh-neh-gah-ee shee-mahss|お水をお願いします~oh-mee-zoo oh oh-neh-gah-ee shee-mahss|メニューをお願いします~meh-nyoo oh oh-neh-gah-ee shee-mahss|ベジタリアンです~beh-jee-tah-ree-ahn dess|おいしいです~oy-shee dess|お会計をお願いします~oh-kah-ee-keh oh oh-neh-gah-ee shee-mahss
駅はどこですか？~eh-kee wah doh-koh dess kah|トイレはどこですか？~toy-reh wah doh-koh dess kah|左です~hee-dah-ree dess|右です~mee-gee dess|まっすぐです~mahss-soo-goo dess|遠いですか？~toh-ee dess kah
今何時ですか？~ee-mah nahn-jee dess kah|今日~kyoh|明日~ah-shtah|昨日~kee-noh|月曜日~geh-tsoo-yoh-bee|八時に~hah-chee-jee nee
母~hah-hah|父~chee-chee|兄~ah-nee|姉~ah-neh|こちらは友達です~koh-chee-rah wah toh-moh-dah-chee dess|お子さんはいますか？~oh-koh-sahn wah ee-mahss kah
いくらですか？~ee-koo-rah dess kah|高すぎます~tah-kah-soo-gee-mahss|これをください~koh-reh oh koo-dah-sah-ee|カードは使えますか？~kah-doh wah tsoo-kah-eh-mahss kah|見ているだけです~mee-teh ee-roo dah-keh dess|もっと大きいのはありますか？~moht-toh oh-kee noh wah ah-ree-mahss kah
予約しています~yoh-yah-koo shteh ee-mahss|二人部屋をお願いします~foo-tah-ree beh-yah oh oh-neh-gah-ee shee-mahss|一泊です~eep-pah-koo dess|私の部屋はどこですか？~wah-tah-shee noh heh-yah wah doh-koh dess kah|Wi-Fiのパスワードは何ですか？~wah-ee-fah-ee noh pah-soo-wah-doh wah nahn dess kah|朝食は何時ですか？~choh-shoh-koo wah nahn-jee dess kah
わかりません~wah-kah-ree-mah-sen|英語を話せますか？~eh-goh oh hah-nah-seh-mahss kah|もっとゆっくりお願いします~moht-toh yook-koo-ree oh-neh-gah-ee shee-mahss|もう一度言ってください~moh ee-chee-doh eet-teh koo-dah-sah-ee|それはどういう意味ですか？~soh-reh wah doh yoo ee-mee dess kah|少しだけ話せます~skoh-shee dah-keh hah-nah-seh-mahss
助けて！~tahss-keh-teh|医者が必要です~ee-shah gah hee-tsoo-yoh dess|警察を呼んでください~keh-sah-tsoo oh yohn-deh koo-dah-sah-ee|道に迷いました~mee-chee nee mah-yoy-mahsh-tah|ここが痛いです~koh-koh gah ee-tah-ee dess|パスポートをなくしました~pah-soo-poh-toh oh nahk-shee-mahsh-tah`,
  zh: `你好~nǐ hǎo|早上好~zǎoshang hǎo|晚上好~wǎnshang hǎo|再见~zàijiàn|明天见~míngtiān jiàn|你好吗？~nǐ hǎo ma
请~qǐng|谢谢~xièxie|不客气~bú kèqi|打扰一下~dǎrǎo yíxià|对不起~duìbuqǐ|没问题~méi wèntí
我叫安娜~wǒ jiào Ānnà|你叫什么名字？~nǐ jiào shénme míngzi|很高兴认识你~hěn gāoxìng rènshi nǐ|我是加拿大人~wǒ shì Jiānádà rén|你是哪里人？~nǐ shì nǎlǐ rén|我在学习~wǒ zài xuéxí
一~yī|二~èr|三~sān|五~wǔ|十~shí|一百~yìbǎi
请给我一杯咖啡~qǐng gěi wǒ yì bēi kāfēi|请给我水~qǐng gěi wǒ shuǐ|请给我菜单~qǐng gěi wǒ càidān|我吃素~wǒ chī sù|很好吃~hěn hǎochī|请结账~qǐng jiézhàng
车站在哪里？~chēzhàn zài nǎlǐ|洗手间在哪里？~xǐshǒujiān zài nǎlǐ|在左边~zài zuǒbian|在右边~zài yòubian|一直走~yìzhí zǒu|远吗？~yuǎn ma
现在几点？~xiànzài jǐ diǎn|今天~jīntiān|明天~míngtiān|昨天~zuótiān|星期一~xīngqīyī|八点~bā diǎn
我妈妈~wǒ māma|我爸爸~wǒ bàba|我哥哥~wǒ gēge|我姐姐~wǒ jiějie|这是我的朋友~zhè shì wǒ de péngyou|你有孩子吗？~nǐ yǒu háizi ma
多少钱？~duōshao qián|太贵了~tài guì le|我要这个~wǒ yào zhège|可以刷卡吗？~kěyǐ shuākǎ ma|我只是看看~wǒ zhǐshì kànkan|有大一点的吗？~yǒu dà yìdiǎn de ma
我有预订~wǒ yǒu yùdìng|一间双人房~yì jiān shuāngrén fáng|住一晚~zhù yì wǎn|我的房间在哪里？~wǒ de fángjiān zài nǎlǐ|Wi-Fi密码是什么？~Wi-Fi mìmǎ shì shénme|几点吃早餐？~jǐ diǎn chī zǎocān
我不明白~wǒ bù míngbai|你会说英语吗？~nǐ huì shuō Yīngyǔ ma|请说慢一点~qǐng shuō màn yìdiǎn|请再说一遍~qǐng zài shuō yí biàn|那是什么意思？~nà shì shénme yìsi|我只会说一点~wǒ zhǐ huì shuō yìdiǎn
救命！~jiùmìng|我需要医生~wǒ xūyào yīshēng|请叫警察~qǐng jiào jǐngchá|我迷路了~wǒ mílù le|这里疼~zhèlǐ téng|我的护照丢了~wǒ de hùzhào diū le`,
  ko: `안녕하세요~ahn-nyung-hah-seh-yoh|좋은 아침이에요~joh-eun ah-chim-ee-eh-yoh|좋은 저녁이에요~joh-eun juh-nyuhk-ee-eh-yoh|안녕히 가세요~ahn-nyung-hee gah-seh-yoh|내일 봐요~neh-eel bwah-yoh|어떻게 지내세요?~uh-dduh-keh jee-neh-seh-yoh
부탁합니다~boo-tahk-hahm-nee-dah|감사합니다~gahm-sah-hahm-nee-dah|천만에요~chun-mahn-eh-yoh|실례합니다~shil-leh-hahm-nee-dah|죄송합니다~jweh-song-hahm-nee-dah|괜찮아요~gwen-chah-nah-yoh
제 이름은 안나예요~jeh ee-reum-eun ahn-nah-yeh-yoh|이름이 뭐예요?~ee-reum-ee mwuh-yeh-yoh|만나서 반갑습니다~mahn-nah-suh bahn-gahp-seum-nee-dah|캐나다에서 왔어요~keh-nah-dah-eh-suh wah-ssuh-yoh|어디에서 오셨어요?~uh-dee-eh-suh oh-shuh-ssuh-yoh|배우고 있어요~beh-oo-goh ee-ssuh-yoh
하나~hah-nah|둘~dool|셋~set|다섯~dah-suht|열~yuhl|백~bek
커피 주세요~kuh-pee joo-seh-yoh|물 주세요~mool joo-seh-yoh|메뉴 주세요~meh-nyoo joo-seh-yoh|저는 채식주의자예요~juh-neun cheh-shik-joo-ee-jah-yeh-yoh|맛있어요~mah-shee-ssuh-yoh|계산서 주세요~gyeh-sahn-suh joo-seh-yoh
역이 어디예요?~yuhk-ee uh-dee-yeh-yoh|화장실이 어디예요?~hwah-jahng-shil-ee uh-dee-yeh-yoh|왼쪽이에요~wen-jjok-ee-eh-yoh|오른쪽이에요~oh-reun-jjok-ee-eh-yoh|쭉 가세요~jjook gah-seh-yoh|멀어요?~muh-ruh-yoh
몇 시예요?~myut shee-yeh-yoh|오늘~oh-neul|내일~neh-eel|어제~uh-jeh|월요일~wuh-ryoh-eel|여덟 시에~yuh-duhl shee-eh
우리 어머니~oo-ree uh-muh-nee|우리 아버지~oo-ree ah-buh-jee|남자 형제~nahm-jah hyung-jeh|여자 형제~yuh-jah hyung-jeh|제 친구예요~jeh chin-goo-yeh-yoh|아이가 있어요?~ah-ee-gah ee-ssuh-yoh
얼마예요?~uhl-mah-yeh-yoh|너무 비싸요~nuh-moo bee-ssah-yoh|이거 주세요~ee-guh joo-seh-yoh|카드 돼요?~kah-deu dweh-yoh|그냥 보고 있어요~geu-nyahng boh-goh ee-ssuh-yoh|더 큰 거 있어요?~duh keun guh ee-ssuh-yoh
예약했어요~yeh-yahk-heh-ssuh-yoh|두 사람 방이요~doo sah-rahm bahng-ee-yoh|하룻밤이요~hah-root-bahm-ee-yoh|제 방이 어디예요?~jeh bahng-ee uh-dee-yeh-yoh|와이파이 비밀번호가 뭐예요?~wah-ee-pah-ee bee-mil-bun-hoh-gah mwuh-yeh-yoh|아침 식사는 언제예요?~ah-chim shik-sah-neun un-jeh-yeh-yoh
이해가 안 돼요~ee-heh-gah ahn dweh-yoh|영어 하세요?~yuhng-uh hah-seh-yoh|천천히 말해 주세요~chun-chun-hee mahl-heh joo-seh-yoh|다시 말해 주세요~dah-shee mahl-heh joo-seh-yoh|그게 무슨 뜻이에요?~geu-geh moo-seun ddeu-shee-eh-yoh|조금만 해요~joh-geum-mahn heh-yoh
도와주세요!~doh-wah-joo-seh-yoh|의사가 필요해요~eu-ee-sah-gah pee-ryoh-heh-yoh|경찰을 불러 주세요~gyung-chah-reul bool-luh joo-seh-yoh|길을 잃었어요~gee-reul ee-ruh-ssuh-yoh|여기가 아파요~yuh-gee-gah ah-pah-yoh|여권을 잃어버렸어요~yuh-gwuh-neul ee-ruh-buh-ryuh-ssuh-yoh`,
  ru: `Здравствуйте~ZDRAHST-vooy-tye|Доброе утро~DOH-bra-ye OO-tra|Добрый вечер~DOH-bry VYE-cher|До свидания~da svee-DAH-nee-ya|До завтра~da ZAHF-tra|Как дела?~kahk dye-LAH
Пожалуйста~pa-ZHAH-loo-sta|Спасибо~spa-SEE-ba|Не за что~NYE za shta|Извините~eez-vee-NEE-tye|Мне очень жаль~mnye OH-chen ZHAHL|Ничего страшного~nee-chee-VOH STRAHSH-na-va
Меня зовут Анна~mee-NYAH za-VOOT AH-na|Как вас зовут?~kahk vahs za-VOOT|Очень приятно~OH-chen pree-YAHT-na|Я из Канады~ya ees ka-NAH-dy|Откуда вы?~at-KOO-da vy|Я учусь~ya oo-CHOOS
Один~a-DEEN|Два~dvah|Три~tree|Пять~pyaht|Десять~DYEH-syat|Сто~stoh
Кофе, пожалуйста~KOH-fye pa-ZHAH-loo-sta|Воду, пожалуйста~VOH-doo pa-ZHAH-loo-sta|Меню, пожалуйста~mee-NYOO pa-ZHAH-loo-sta|Я вегетарианка~ya vee-gee-ta-ree-AHN-ka|Очень вкусно~OH-chen FKOOS-na|Счёт, пожалуйста~SHYOHT pa-ZHAH-loo-sta
Где вокзал?~gdye vahk-ZAHL|Где туалет?~gdye too-a-LYET|Налево~na-LYEH-va|Направо~na-PRAH-va|Прямо~PRYAH-ma|Это далеко?~EH-ta da-lee-KOH
Который час?~ka-TOH-ry chahs|Сегодня~see-VOHD-nya|Завтра~ZAHF-tra|Вчера~fchee-RAH|Понедельник~pa-nee-DYEL-neek|В восемь часов~v VOH-syem chee-SOHF
Моя мама~ma-YAH MAH-ma|Мой папа~moy PAH-pa|Мой брат~moy BRAHT|Моя сестра~ma-YAH sees-TRAH|Это мой друг~EH-ta moy DROOK|У вас есть дети?~oo vahs yest DYEH-tee
Сколько это стоит?~SKOHL-ka EH-ta STOH-eet|Это слишком дорого~EH-ta SLEESH-kam DOH-ra-ga|Я хочу это~ya kha-CHOO EH-ta|Можно картой?~MOHZH-na KAHR-toy|Я просто смотрю~ya PROH-sta sma-TRYOO|Есть побольше?~yest pa-BOHL-she
У меня бронь~oo mee-NYAH BROHN|Номер на двоих~NOH-mer na dva-EEKH|На одну ночь~na ad-NOO NOHCH|Где мой номер?~gdye moy NOH-mer|Какой пароль от вай-фая?~ka-KOY pa-ROHL at vy-FAH-ya|Когда завтрак?~kahg-DAH ZAHF-trak
Я не понимаю~ya nye pa-nee-MAH-yoo|Вы говорите по-английски?~vy ga-va-REE-tye pa ahn-GLEES-kee|Помедленнее, пожалуйста~pa-MYED-lyen-nye-ye pa-ZHAH-loo-sta|Повторите, пожалуйста~paf-ta-REE-tye pa-ZHAH-loo-sta|Что это значит?~shtoh EH-ta ZNAH-cheet|Я говорю только немного~ya ga-va-RYOO TOHL-ka neem-NOH-ga
Помогите!~pa-ma-GHEE-tye|Мне нужен врач~mnye NOO-zhen VRAHCH|Вызовите полицию~VY-za-vee-tye pa-LEE-tsy-yoo|Я заблудилась~ya za-bloo-DEE-las|Здесь болит~zdyes ba-LEET|Я потеряла паспорт~ya pa-tee-RYAH-la PAHS-part`,
  ar: `مرحبا~MAR-ha-ban|صباح الخير~sa-BAH al-KHAYR|مساء الخير~ma-SAH al-KHAYR|مع السلامة~MA-a as-sa-LAH-ma|أراك غدا~a-RAHK GHA-dan|كيف حالك؟~KAYF HAH-lak
من فضلك~min FAD-lak|شكرا~SHUK-ran|عفوا~AF-wan|لو سمحت~law sa-MAHT|أنا آسفة~A-na AH-si-fa|لا مشكلة~la mush-KI-la
اسمي آنا~IS-mee AH-na|ما اسمك؟~ma IS-muk|تشرفنا~ta-shar-RAF-na|أنا من كندا~A-na min KA-na-da|من أين أنت؟~min AY-na ant|أنا أتعلم~A-na a-ta-AL-lam
واحد~WAH-hid|اثنان~ith-NAHN|ثلاثة~tha-LAH-tha|خمسة~KHAM-sa|عشرة~A-sha-ra|مئة~MI-a
قهوة، من فضلك~QAH-wa min FAD-lak|ماء، من فضلك~MAH min FAD-lak|القائمة، من فضلك~al-QAH-i-ma min FAD-lak|أنا نباتية~A-na na-ba-TEE-ya|إنه لذيذ~IN-na-hu la-DHEEDH|الحساب، من فضلك~al-hi-SAHB min FAD-lak
أين المحطة؟~AY-na al-ma-HAT-ta|أين الحمام؟~AY-na al-ham-MAHM|على اليسار~A-la al-ya-SAHR|على اليمين~A-la al-ya-MEEN|إلى الأمام~I-la al-a-MAHM|هل هو بعيد؟~hal HU-wa ba-EED
كم الساعة؟~kam as-SAH-a|اليوم~al-YAWM|غدا~GHA-dan|أمس~ams|يوم الاثنين~yawm al-ith-NAYN|الساعة الثامنة~as-SAH-a ath-THAH-mi-na
أمي~UM-mee|أبي~A-bee|أخي~A-khee|أختي~UKH-tee|هذا صديقي~HAH-dha sa-DEE-qee|هل عندك أطفال؟~hal IN-dak at-FAHL
بكم هذا؟~bi-KAM HAH-dha|هذا غال جدا~HAH-dha GHAH-lin JID-dan|أريد هذا~u-REED HAH-dha|هل تقبلون البطاقات؟~hal taq-ba-LOON al-bi-ta-QAHT|أنا أتفرج فقط~A-na a-ta-FAR-raj FA-qat|هل عندك أكبر؟~hal IN-dak AK-bar
عندي حجز~IN-dee HAJZ|غرفة لشخصين~GHUR-fa li-shakh-SAYN|لليلة واحدة~li-LAY-la WAH-hi-da|أين غرفتي؟~AY-na GHUR-fa-tee|ما كلمة سر الواي فاي؟~ma KA-li-mat sirr al-wy-fy|متى الفطور؟~MA-ta al-fu-TOOR
لا أفهم~la AF-ham|هل تتكلم الإنجليزية؟~hal ta-ta-KAL-lam al-in-glee-ZEE-ya|ببطء، من فضلك~bi-BUT min FAD-lak|هل يمكنك أن تعيد؟~hal YUM-ki-nuk an tu-EED|ماذا يعني هذا؟~MAH-dha YA-nee HAH-dha|أتكلم قليلا فقط~a-ta-KAL-lam qa-LEE-lan FA-qat
النجدة!~an-NAJ-da|أحتاج إلى طبيب~ah-TAHJ I-la ta-BEEB|اتصل بالشرطة~it-TA-sil bish-SHUR-ta|أنا تائهة~A-na TAH-i-ha|يؤلمني هنا~yu-LI-mu-nee HU-na|فقدت جواز سفري~fa-QAD-tu ja-WAHZ SA-fa-ree`,
  hi: `नमस्ते~nuh-muh-STAY|सुप्रभात~soo-pruh-BHAHT|शुभ संध्या~shoobh SUHN-dhyah|अलविदा~uhl-vee-DAH|कल मिलते हैं~kuhl MIL-tay hain|आप कैसे हैं?~ahp KAY-say hain
कृपया~KRIP-yah|धन्यवाद~dhuhn-yuh-VAHD|कोई बात नहीं~KOH-ee BAHT nuh-HEEN|सुनिए~SOO-nee-yay|माफ़ कीजिए~MAHF KEE-jee-yay|कोई समस्या नहीं~KOH-ee suh-MUHS-yah nuh-HEEN
मेरा नाम अन्ना है~MAY-rah NAHM UHN-nah hai|आपका नाम क्या है?~AHP-kah NAHM KYAH hai|आपसे मिलकर ख़ुशी हुई~AHP-say MIL-kuhr KHOO-shee HOO-ee|मैं कनाडा से हूँ~main KUH-nah-dah say hoon|आप कहाँ से हैं?~ahp kuh-HAHN say hain|मैं सीख रही हूँ~main SEEKH ruh-HEE hoon
एक~ayk|दो~doh|तीन~teen|पाँच~pahnch|दस~duhs|सौ~sow
एक कॉफ़ी दीजिए~ayk KAW-fee DEE-jee-yay|पानी दीजिए~PAH-nee DEE-jee-yay|मेन्यू दीजिए~MEN-yoo DEE-jee-yay|मैं शाकाहारी हूँ~main shah-kah-HAH-ree hoon|यह स्वादिष्ट है~yeh SVAH-disht hai|बिल दीजिए~bil DEE-jee-yay
स्टेशन कहाँ है?~STAY-shun kuh-HAHN hai|शौचालय कहाँ है?~show-CHAH-lay kuh-HAHN hai|बाईं तरफ़~BAH-een tuh-RUHF|दाईं तरफ़~DAH-een tuh-RUHF|सीधे~SEE-dhay|क्या यह दूर है?~kyah yeh DOOR hai
कितने बजे हैं?~KIT-nay BUH-jay hain|आज~ahj|आने वाला कल~AH-nay VAH-lah kuhl|बीता हुआ कल~BEE-tah HOO-ah kuhl|सोमवार~SOHM-vahr|आठ बजे~AHT BUH-jay
मेरी माँ~MAY-ree MAHN|मेरे पिता~MAY-ray pi-TAH|मेरा भाई~MAY-rah BHAH-ee|मेरी बहन~MAY-ree BEH-hen|यह मेरा दोस्त है~yeh MAY-rah DOHST hai|क्या आपके बच्चे हैं?~kyah AHP-kay BUHCH-chay hain
यह कितने का है?~yeh KIT-nay kah hai|यह बहुत महँगा है~yeh BUH-hoht MEH-hen-gah hai|मुझे यह चाहिए~MOO-jhay yeh CHAH-hee-yay|क्या आप कार्ड लेते हैं?~kyah ahp KAHRD LAY-tay hain|मैं बस देख रही हूँ~main buhs DAYKH ruh-HEE hoon|क्या इससे बड़ा है?~kyah IS-say BUH-rah hai
मेरी बुकिंग है~MAY-ree BOO-king hai|दो लोगों के लिए कमरा~doh LOH-gohn kay LEE-yay KUHM-rah|एक रात के लिए~ayk RAHT kay LEE-yay|मेरा कमरा कहाँ है?~MAY-rah KUHM-rah kuh-HAHN hai|वाई-फ़ाई का पासवर्ड क्या है?~VY-fy kah PAHS-vurd KYAH hai|नाश्ता कब है?~NAHSH-tah KUHB hai
मुझे समझ नहीं आया~MOO-jhay SUH-muhjh nuh-HEEN AH-yah|क्या आप अंग्रेज़ी बोलते हैं?~kyah ahp uhn-GRAY-zee BOHL-tay hain|धीरे बोलिए~DHEE-ray BOH-lee-yay|क्या आप दोहरा सकते हैं?~kyah ahp doh-huh-RAH SUHK-tay hain|इसका मतलब क्या है?~IS-kah MUHT-luhb KYAH hai|मैं थोड़ा ही बोलती हूँ~main THOH-rah hee BOHL-tee hoon
बचाओ!~buh-CHAH-oh|मुझे डॉक्टर चाहिए~MOO-jhay DAWK-tur CHAH-hee-yay|पुलिस को बुलाइए~POO-lis koh boo-LAH-ee-yay|मैं रास्ता भूल गई हूँ~main RAHS-tah BHOOL guh-EE hoon|यहाँ दर्द है~yuh-HAHN DUHRD hai|मेरा पासपोर्ट खो गया है~MAY-rah PAHS-port KHOH guh-YAH hai`,
};
/** {code: twelve lessons of six [phrase, sound]}. */
export const PHRASES = Object.freeze(Object.fromEntries(Object.entries(TABLE).map(([code, text]) => [code, text.split("\n").map(row => row.split("|").map(each => each.split("~")))])));
/** Some phrases change with the person who says them: one of them, and its end for a man. */
const HERS = Object.freeze({ es: ["Soy vegetariana", "vegetariano"], fr: ["Je suis perdue", "perdu"], it: ["Mi sono persa", "perso"], pt: ["Obrigada", "obrigado"], de: ["Ich bin Vegetarierin", "Vegetarier"], ru: ["Я заблудилась", "заблудился"], ar: ["أنا آسفة", "آسف"], hi: ["मैं सीख रही हूँ", "रहा हूँ"] });
export const HAS_HERS = code => Object.hasOwn(HERS, code);

/** The steps of one lesson, whole: words, question and all. `heading`, `text` and `check` as in lessons-source.mjs. */
export function phraseSteps(code, at) {
  const rows = PHRASES[code]?.[at]; if (!rows) return null;
  const means = MEANINGS[at], line = i => `${rows[i][0]} | ${rows[i][1]} | ${means[i]}`;
  const other = (i, step) => (i + step) % 6;
  const meaning = i => ({ question: `What does “${rows[i][0]}” mean?`, options: [means[i], means[other(i, 2)], means[other(i, 5)]], answer: 0, why: "" });
  const saying = i => ({ question: `How do you say “${means[i]}”?`, options: [rows[i][0], rows[other(i, 1)][0], rows[other(i, 4)][0]], answer: 0, why: "" });
  const aloud = "Say each one aloud, twice, before you go on.";
  const gender = HAS_HERS(code) ? [`A woman says these phrases. A man changes the end of some words: “${HERS[code][0]}” becomes “${HERS[code][1]}”.`] : [];
  return [
    { heading: "The first three", text: [aloud, line(0), line(1), line(2)], check: meaning(1) },
    { heading: "Three more", text: [aloud, line(3), line(4), line(5)], check: saying(4) },
    { heading: "All six together", text: ["Cover the meanings with your hand and say what each one means.", ...rows.map((_, i) => line(i)), ...gender], check: meaning(5) },
  ];
}
