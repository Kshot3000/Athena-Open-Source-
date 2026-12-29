// WORLD-LIVE-1: where cities are, so a game or a report can be put on the globe
// without asking a server. Names, regions and positions come from GeoNames
// (geonames.org, CC BY 4.0), cut down to large cities and the cities where the
// major leagues play, and rounded to a hundredth of a degree. Generated; one
// entry is name|country|US state|latitude|longitude.
const TABLE = `a coruna|ES||43.37|-8.4;aachen|DE||50.78|6.08;aalborg|DK||57.05|9.92;aba|NG||5.11|7.37;abbotsford|CA||49.06|-122.25;aberdeen|GB||57.14|-2.1;abidjan|CI||5.35|-4
abilene|US|TX|32.45|-99.73;abobo|CI||5.42|-4.02;abu ghurayb|IQ||33.31|44.18;acapulco de juarez|MX||16.85|-99.91;accra|GH||5.56|-0.2
acilia castel fusano ostia antica|IT||41.76|12.33;adana|TR||36.99|35.33;adapazarı|TR||40.78|30.4;addis ababa|ET||9.02|38.75;adelaide|AU||-34.93|138.6
adıyaman|TR||37.76|38.28;afyonkarahisar|TR||38.76|30.54;agra|IN||27.18|78.02;aguascalientes|MX||21.88|-102.28;ahmedabad|IN||23.03|72.59;ahvaz|IR||31.32|48.68
aix en provence|FR||43.53|5.45;akron|US|OH|41.08|-81.52;aksaray|TR||38.37|34.03;albacete|ES||38.99|-1.86;albuquerque|US|NM|35.08|-106.65;alcala de henares|ES||40.48|-3.36
alcorcon|ES||40.35|-3.82;aleppo|SY||36.2|37.16;alexandria|EG||31.2|29.92;alexandria|US|VA|38.8|-77.05;algiers|DZ||36.73|3.09;alhambra|US|AZ|33.5|-112.13
alicante|ES||38.35|-0.48;aligarh|IN||27.88|78.07;allahabad|IN||25.44|81.84;allentown|US|PA|40.61|-75.49;almaty|KZ||43.26|76.93;almere stad|NL||52.37|5.21
almeria|ES||36.84|-2.46;amadora|PT||38.75|-9.23;amarillo|US|TX|35.22|-101.83;amersfoort|NL||52.16|5.39;amherst|US|NY|42.98|-78.8;amiens|FR||49.9|2.3;amman|JO||31.96|35.95
amritsar|IN||31.62|74.88;amsterdam|NL||52.37|4.89;anaheim|US|CA|33.84|-117.91;anchorage|US|AK|61.22|-149.9;angers|FR||47.47|-0.55;ankara|TR||39.92|32.85
anshan|CN||41.12|122.99;antakya|TR||36.21|36.16;antalya|TR||36.91|30.7;antananarivo|MG||-18.91|47.54;antwerpen|BE||51.22|4.4;anyang|CN||36.1|114.38
apeldoorn|NL||52.21|5.97;arad|RO||46.18|21.32;archway|GB||51.57|-0.13;arequipa|PE||-16.4|-71.53;arhus|DK||56.16|10.21;arlington|US|TX|32.74|-97.11
arlington|US|VA|38.88|-77.1;arnavutkoy|TR||41.18|28.74;arnhem|NL||51.98|5.91;as sulaymaniyah|IQ||35.56|45.43;ashgabat|TM||37.95|58.38;astoria|US|NY|40.77|-73.93
asuncion|PY||-25.29|-57.65;atasehir|TR||40.98|29.12;athens|GR||37.98|23.73;athina|GR||37.98|23.73;atlanta|US|GA|33.75|-84.39;augsburg|DE||48.37|10.9
aurangabad|IN||19.88|75.34;aurora|US|CO|39.73|-104.83;aurora|US|IL|41.76|-88.32;austin|US|TX|30.27|-97.74;aydın|TR||37.85|27.84;azcapotzalco|MX||19.49|-99.19
bacau|RO||46.57|26.91;badajoz|ES||38.88|-6.97;badalona|ES||41.45|2.25;bagcılar|TR||41.04|28.86;baghdad|IQ||33.34|44.4;bahcelievler|TR||41|28.86;baia mare|RO||47.66|23.57
bakersfield|US|CA|35.37|-119.02;baku|AZ||40.38|49.89;baltimore|US|MD|39.29|-76.61;balıkesir|TR||39.65|27.89;bamako|ML||12.65|-8;bandar lampung|ID||-5.43|105.26
bandung|ID||-6.92|107.61;bangkok|TH||13.75|100.5;baoding|CN||38.85|115.49;baotou|CN||40.58|110.02;barcelona|ES||41.39|2.16;bareilly|IN||28.37|79.43;bari|IT||41.12|16.87
barquisimeto|VE||10.06|-69.36;barranquilla|CO||10.97|-74.78;barrie|CA||44.4|-79.67;basaksehir|TR||41.09|28.8;basel|CH||47.56|7.57;basildon|GB||51.57|0.46
basrah|IQ||30.51|47.78;batam|ID||1.15|104.02;batman|TR||37.89|41.13;baton rouge|US|LA|30.44|-91.19;battagram|PK||34.68|73.02;bayan nur|CN||40.74|107.39
beijing|CN||39.91|116.4;beirut|LB||33.89|35.5;bekasi|ID||-6.23|106.99;belem|BR||-1.46|-48.5;belfast|GB||54.6|-5.93;belgrade|RS||44.8|20.47;bellevue|US|WA|47.61|-122.2
belo horizonte|BR||-19.92|-43.94;bengaluru|IN||12.97|77.59;benin city|NG||6.34|5.63;benito juarez|MX||19.4|-99.16;benxi|CN||41.29|123.77;beograd|RS||44.8|20.47
bergamo|IT||45.7|9.67;bergen|NO||60.39|5.32;berkeley|US|CA|37.87|-122.27;berlin|DE||52.52|13.41;bern|CH||46.95|7.45;besancon|FR||47.25|6.02;bexley|GB||51.44|0.15
beylikduzu|TR||40.98|28.64;bhiwandi|IN||19.3|73.06;bhopal|IN||23.25|77.4;bhubaneshwar|IN||20.27|85.83;białystok|PL||53.13|23.16;bielany|PL||52.29|20.94
bielefeld|DE||52.03|8.53;bielsko biala|PL||49.82|19.05;bila tserkva|UA||49.81|30.11;bilbao|ES||43.26|-2.93;birkenhead|GB||53.39|-3.01;birmingham|GB||52.48|-1.9
birmingham|US|AL|33.52|-86.8;bishkek|KG||42.87|74.59;blackburn|GB||53.75|-2.48;blackpool|GB||53.82|-3.05;bochum|DE||51.48|7.22;bodo|NO||67.28|14.41;bogor|ID||-6.59|106.79
bogota|CO||4.61|-74.08;boise|US|ID|43.61|-116.2;bologna|IT||44.49|11.34;bolton|GB||53.58|-2.43;bonn|DE||50.73|7.1;bordeaux|FR||44.84|-0.58;borough park|US|NY|40.63|-74
boston|US|MA|42.36|-71.06;boumerdas|DZ||36.77|3.48;bournemouth|GB||50.72|-1.88;bradenton|US|FL|27.5|-82.57;bradford|GB||53.79|-1.75;braga|PT||41.55|-8.42
braila|RO||45.27|27.97;brampton|CA||43.68|-79.77;brasilia|BR||-15.78|-47.93;brasov|RO||45.65|25.61;bratislava|SK||48.15|17.11;braunschweig|DE||52.27|10.53
brazzaville|CG||-4.27|15.28;breda|NL||51.59|4.78;bremen|DE||53.08|8.81;brentford|GB||51.49|-0.31;brescia|IT||45.54|10.21;brest|FR||48.39|-4.49
bridgeport|US|CT|41.18|-73.19;brighton|GB||50.83|-0.14;brisbane|AU||-27.47|153.03;bristol|GB||51.46|-2.6;brno|CZ||49.2|16.61;bronx|US|NY|40.85|-73.87
brooklyn|US|NY|40.65|-73.95;brownsville|US|TX|25.9|-97.5;bruges|BE||51.21|3.22;brugge|BE||51.21|3.22;brussels|BE||50.85|4.35;bruxelles|BE||50.85|4.35
bucharest|RO||44.43|26.11;bucheon si|KR||37.5|126.78;budapest|HU||47.5|19.04;budta|PH||7.2|124.44;buenavista|MX||19.61|-99.17;buenos aires|AR||-34.61|-58.38
buffalo|US|NY|42.89|-78.88;burgas|BG||42.51|27.47;burgos|ES||42.34|-3.7;burlington|CA||43.39|-79.84;burnaby|CA||49.27|-122.95;burnley|GB||53.8|-2.23;bursa|TR||40.2|29.06
burton upon trent|GB||52.81|-1.64;busan|KR||35.1|129.03;buyukcekmece|TR||41.02|28.59;buzau|RO||45.15|26.83;bydgoszcz|PL||53.12|18.01;bytom|PL||50.35|18.93
cadiz|ES||36.53|-6.29;cagliari|IT||39.23|9.12;cairns|AU||-16.92|145.77;cairo|EG||30.06|31.25;calgary|CA||51.05|-114.09;cali|CO||3.44|-76.52;callao|PE||-12.06|-77.12
caloocan city|PH||14.65|120.97;camayenne|GN||9.54|-13.69;cambridge|CA||43.36|-80.31;cambridge|GB||52.2|0.12;campeche|MX||19.84|-90.53;campinas|BR||-22.91|-47.06
campo grande|BR||-20.44|-54.65;canberra|AU||-35.28|149.13;cancun|MX||21.17|-86.85;cankaya|TR||39.92|32.86;cape coral|US|FL|26.56|-81.95;cape town|ZA||-33.93|18.42
caracas|VE||10.49|-66.88;cardiff|GB||51.48|-3.18;carrollton|US|TX|32.95|-96.89;carson|US|CA|33.83|-118.28;cartagena|CO||10.4|-75.51;cartagena|ES||37.61|-0.99
cary|US|NC|35.79|-78.78;casablanca|MA||33.59|-7.61;castello de la plana|ES||39.99|-0.05;catania|IT||37.49|15.07;cebu city|PH||10.32|123.89;cedar rapids|US|IA|42.01|-91.64
celaya|MX||20.52|-100.82;cergy pontoise|FR||49.04|2.08;chalco|MX||19.26|-98.9;chamartin|ES||40.46|-3.68;chandigarh|IN||30.74|76.79;chandler|US|AZ|33.31|-111.84
changchun|CN||43.88|125.32;changsha|CN||28.2|112.97;changshu city|CN||31.65|120.74;changzhou|CN||31.77|119.95;charleroi|BE||50.41|4.44;charleston|US|SC|32.78|-79.93
charlotte|US|NC|35.23|-80.84;chattanooga|US|TN|35.05|-85.31;chelyabinsk|RU||55.15|61.43;chemnitz|DE||50.84|12.93;chengdu|CN||30.67|104.07;chennai|IN||13.09|80.28
cherkasy|UA||49.43|32.06;chernihiv|UA||51.51|31.28;chernivtsi|UA||48.29|25.94;chesapeake|US|VA|36.82|-76.27;chester|US|PA|39.85|-75.36;chetumal|MX||18.51|-88.3
chiba|JP||35.6|140.12;chicago|US|IL|41.85|-87.65;chicoloapan|MX||19.42|-98.9;chihuahua|MX||28.64|-106.09;chilpancingo|MX||17.55|-99.51;chittagong|BD||22.34|91.83
chongqing|CN||29.56|106.55;chula vista|US|CA|32.64|-117.08;cincinnati|US|OH|39.13|-84.51;city of balikpapan|ID||-1.24|116.89;city of westminster|GB||51.5|-0.14
ciudad acuna|MX||29.32|-100.95;ciudad apodaca|MX||25.78|-100.19;ciudad benito juarez|MX||25.65|-100.1;ciudad de mexico|MX||19.43|-99.13;ciudad del carmen|MX||18.65|-91.83
ciudad general escobedo|MX||25.8|-100.32;ciudad guayana|VE||8.35|-62.64;ciudad lineal|ES||40.45|-3.65;ciudad lopez mateos|MX||19.56|-99.26;ciudad madero|MX||22.27|-97.84
ciudad nezahualcoyotl|MX||19.4|-99.01;ciudad obregon|MX||27.49|-109.94;ciudad valles|MX||22|-99.01;ciudad victoria|MX||23.74|-99.15;clarksville|US|TN|36.53|-87.36
clearwater|US|FL|27.97|-82.8;clermont ferrand|FR||45.78|3.09;cleveland|US|OH|41.5|-81.7;cluj napoca|RO||46.77|23.6;coacalco|MX||19.63|-99.11;coatzacoalcos|MX||18.15|-94.44
cochabamba|BO||-17.39|-66.16;coimbatore|IN||11.01|76.97;colchester|GB||51.89|0.9;colima|MX||19.25|-103.73;college park|US|GA|33.65|-84.45;cologne|DE||50.93|6.95
colorado springs|US|CO|38.83|-104.82;columbia|US|SC|34|-81.03;columbus|US|GA|32.46|-84.99;columbus|US|OH|39.96|-83;conakry|GN||9.54|-13.68;concord|US|CA|37.98|-122.03
constanta|RO||44.18|28.63;copenhagen|DK||55.68|12.57;coquitlam|CA||49.28|-122.78;coral springs|US|FL|26.27|-80.27;cordoba|AR||-31.41|-64.18;cordoba|ES||37.89|-4.77
cordoba|MX||18.88|-96.93;cork|IE||51.9|-8.47;corlu|TR||41.16|27.8;cornella de llobregat|ES||41.35|2.08;corona|US|CA|33.88|-117.57;corpus christi|US|TX|27.8|-97.4
corum|TR||40.55|34.95;cotonou|BJ||6.37|2.42;coventry|GB||52.41|-1.51;coyoacan|MX||19.35|-99.16;craiova|RO||44.32|23.8;crawley|GB||51.11|-0.18;croydon|GB||51.38|-0.1
cuauhtemoc|MX||19.45|-99.15;cuautitlan izcalli|MX||19.64|-99.22;cuautla|MX||18.81|-98.94;cucuta|CO||7.89|-72.51;cuernavaca|MX||18.93|-99.23;culiacan|MX||24.79|-107.39
curitiba|BR||-25.43|-49.27;czestochowa|PL||50.8|19.12;da nang|VN||16.07|108.22;dabrowa gornicza|PL||50.33|19.2;dadonghai|CN||18.22|109.51;daegu|KR||35.87|128.59
daejeon|KR||36.35|127.38;dakar|SN||14.69|-17.44;dalian|CN||38.91|121.6;dallas|US|TX|32.78|-96.81;damascus|SY||33.51|36.29;dammam|SA||26.43|50.1
dar es salaam|TZ||-6.82|39.27;darmstadt|DE||49.87|8.65;darwin|AU||-12.46|130.84;datong|CN||40.09|113.29;davao|PH||7.07|125.61;dayton|US|OH|39.76|-84.19
debrecen|HU||47.53|21.62;decines charpieu|FR||45.77|4.96;deer valley|US|AZ|33.68|-112.13;delegacion cuajimalpa de morelos|MX||19.37|-99.29;delhi|IN||28.65|77.23
denizli|TR||37.77|29.09;denpasar|ID||-8.65|115.22;denton|US|TX|33.21|-97.13;denver|US|CO|39.74|-104.98;depok|ID||-6.4|106.82;derby|GB||52.92|-1.48;derince|TR||40.76|29.81
des moines|US|IA|41.6|-93.61;detroit|US|MI|42.33|-83.05;dhaka|BD||23.71|90.41;dijon|FR||47.32|5.02;diyarbakır|TR||37.91|40.22;dnipro|UA||48.46|35.04
dombivli|IN||19.22|73.08;doncaster|GB||53.52|-1.13;donetsk|UA||48.02|37.8;dongguan|CN||23.02|113.75;donostia / san sebastian|ES||43.31|-1.97
donostia san sebastian|ES||43.31|-1.97;dortmund|DE||51.51|7.47;dos hermanas|ES||37.28|-5.92;douala|CM||4.05|9.7;dresden|DE||51.05|13.74;dubai|AE||25.08|55.31
dublin|IE||53.33|-6.25;dudley|GB||52.5|-2.08;duisburg|DE||51.43|6.77;dundee|GB||56.47|-2.97;dunedin|US|FL|28.02|-82.77;duque de caxias|BR||-22.79|-43.31
durban|ZA||-29.86|31.03;durham|US|NC|35.99|-78.9;dusseldorf|DE||51.22|6.78;east chattanooga|US|TN|35.07|-85.25;east flatbush|US|NY|40.65|-73.93
east hampton|US|VA|37.04|-76.33;east los angeles|US|CA|34.02|-118.17;east rutherford|US|NJ|40.83|-74.1;ecatepec de morelos|MX||19.6|-99.06;edinburgh|GB||55.95|-3.2
edirne|TR||41.68|26.56;edmonton|CA||53.55|-113.47;eindhoven|NL||51.44|5.48;el paso|US|TX|31.76|-106.49;elazıg|TR||38.67|39.22;elblag|PL||54.15|19.41;elche|ES||38.26|-0.7
elizabeth|US|NJ|40.66|-74.21;elk grove|US|CA|38.41|-121.37;elmont|US|NY|40.7|-73.71;enschede|NL||52.22|6.9;ensenada|MX||31.87|-116.6;erbil|IQ||36.18|44.01
erfurt|DE||50.98|11.03;erzurum|TR||39.91|41.28;escondido|US|CA|33.12|-117.09;esenler|TR||41.04|28.88;esenyurt|TR||41.03|28.68;eskisehir|TR||39.78|30.52
espoo|FI||60.21|24.65;essen|DE||51.46|7.01;etobicoke|CA||43.65|-79.57;eugene|US|OR|44.05|-123.09;faisalabad|PK||31.42|73.09;falmer|GB||50.83|-0.14
faridabad|IN||28.41|77.31;fayetteville|US|NC|35.05|-78.88;fes|MA||34.03|-5;firenze|IT||43.78|11.25;florence|IT||43.78|11.25;foggia|IT||41.46|15.55
fontana|US|CA|34.09|-117.44;fort collins|US|CO|40.59|-105.08;fort lauderdale|US|FL|26.12|-80.14;fort myers|US|FL|26.62|-81.84;fort wayne|US|IN|41.13|-85.13
fort worth|US|TX|32.73|-97.32;fortaleza|BR||-3.72|-38.54;foshan|CN||23.03|113.13;foxborough|US|MA|42.07|-71.25;frankfurt am main|DE||50.12|8.68;freetown|SL||8.49|-13.24
freiburg|DE||48|7.85;fremont|US|CA|37.55|-121.99;fresnillo|MX||23.18|-102.87;fresno|US|CA|36.75|-119.77;frisco|US|TX|33.15|-96.82;fuenlabrada|ES||40.28|-3.79
fukuoka|JP||33.6|130.42;fullerton|US|CA|33.87|-117.93;fushun|CN||41.89|123.94;fuzhou|CN||26.06|119.31;gainesville|US|FL|29.65|-82.32;galati|RO||45.44|28.05
ganja|AZ||40.68|46.36;garden grove|US|CA|33.77|-117.94;garland|US|TX|32.91|-96.64;gasteiz / vitoria|ES||42.85|-2.67;gatineau|CA||45.48|-75.7;gaziantep|TR||37.06|37.38
gdansk|PL||54.35|18.65;gdynia|PL||54.52|18.53;gebze|TR||40.8|29.43;geelong|AU||-38.15|144.36;gelsenkirchen|DE||51.51|7.1;geneva|CH||46.2|6.15;geneve|CH||46.2|6.15
genoa|IT||44.4|8.94;gent|BE||51.05|3.72;getafe|ES||40.31|-3.73;ghaziabad|IN||28.67|77.44;gijon|ES||43.54|-5.66;gilbert|US|AZ|33.35|-111.79;girona|ES||41.98|2.82
giza|EG||30.01|31.21;glasgow|GB||55.87|-4.26;glendale|US|AZ|33.54|-112.19;glendale|US|CA|34.14|-118.26;gliwice|PL||50.3|18.68;gloucester|GB||51.87|-2.24
goiania|BR||-16.68|-49.25;gold coast|AU||-28|153.43;gomez palacio|MX||25.57|-103.5;goodyear|US|AZ|33.44|-112.36;gorakhpur|IN||29.45|75.67
gorzow wielkopolski|PL||52.74|15.23;goteborg|SE||57.71|11.97;gottingen|DE||51.53|9.93;goyang si|KR||37.66|126.83;granada|ES||37.19|-3.61;grand prairie|US|TX|32.75|-97
grand rapids|US|MI|42.96|-85.67;graz|AT||47.07|15.45;greater sudbury|CA||46.49|-80.99;green bay|US|WI|44.52|-88.02;greensboro|US|NC|36.07|-79.79;grenoble|FR||45.18|5.71
grimsby|GB||53.57|-0.08;groningen|NL||53.22|6.57;guadalajara|MX||20.67|-103.39;guadalupe|MX||25.68|-100.26;guangzhou|CN||23.12|113.25;guankou|CN||28.16|113.63
guarulhos|BR||-23.46|-46.53;guatemala city|GT||14.64|-90.51;guayaquil|EC||-2.2|-79.89;guiyang|CN||26.58|106.72;gujranwala|PK||32.16|74.19
gustavo adolfo madero|MX||19.49|-99.11;guwahati|IN||26.18|91.75;gwalior|IN||26.23|78.17;gwangju|KR||35.15|126.92;gyor|HU||47.68|17.64;haarlem|NL||52.38|4.64
hagen|DE||51.36|7.47;halifax|CA||44.65|-63.57;halle (saale)|DE||51.48|11.98;hamburg|DE||53.55|9.99;hamilton|CA||43.25|-79.85;hamm|DE||51.68|7.82;hampton|US|VA|37.03|-76.35
handan|CN||36.6|114.47;hangzhou|CN||30.29|120.16;hannover|DE||52.37|9.73;hanoi|VN||21.02|105.84;haora|IN||22.58|88.32;harare|ZW||-17.83|31.05;harbin|CN||45.75|126.65
hartford|US|CT|41.76|-72.69;hastings|GB||50.86|0.57;havana|CU||23.13|-82.38;hayward|US|CA|37.67|-122.08;hefei|CN||31.86|117.28;hegang|CN||47.35|130.3
heidelberg|DE||49.41|8.69;heilbronn|DE||49.14|9.22;helsinki|FI||60.17|24.94;henderson|US|NV|36.04|-114.98;hengyang|CN||26.89|112.62;hermosillo|MX||29.1|-110.98
herne|DE||51.54|7.23;heroica matamoros|MX||25.88|-97.5;hialeah|US|FL|25.86|-80.28;high wycombe|GB||51.63|-0.75;hiroshima|JP||34.4|132.45;ho chi minh city|VN||10.82|106.63
hobart|AU||-42.88|147.33;hohhot|CN||40.81|111.65;hollywood|US|FL|26.01|-80.15;homs|SY||34.73|36.72;hong kong|HK||22.28|114.17;honolulu|US|HI|21.31|-157.86
hoofddorp|NL||52.3|4.69;horlivka|UA||48.34|38.05;houston|US|TX|29.76|-95.36;huaibei|CN||33.97|116.79;huainan|CN||32.63|117;hubli|IN||15.35|75.13
huddersfield|GB||53.65|-1.78;huelva|ES||37.27|-6.94;huixquilucan|MX||19.36|-99.35;hull|GB||53.74|-0.34;huntington beach|US|CA|33.66|-118;huntsville|US|AL|34.73|-86.59
hyderabad|IN||17.38|78.46;hyderabad|PK||25.39|68.37;iasi|RO||47.17|27.6;ibadan|NG||7.38|3.91;ilorin|NG||8.5|4.54;incheon|KR||37.46|126.71;indianapolis|US|IN|39.77|-86.16
indore|IN||22.72|75.83;inegol|TR||40.08|29.51;inglewood|US|CA|33.96|-118.35;ingolstadt|DE||48.77|11.42;innsbruck|AT||47.26|11.39;ipswich|GB||52.06|1.16
irakleion|GR||35.33|25.14;irapuato|MX||20.68|-101.36;ironville|US|KY|38.46|-82.69;irvine|US|CA|33.67|-117.82;irving|US|TX|32.81|-96.95;isfahan|IR||32.65|51.67
iskenderun|TR||36.59|36.17;islington|GB||51.54|-0.1;isparta|TR||37.76|30.55;istanbul|TR||41.01|28.95;ivano frankivsk|UA||48.92|24.71;ixtapaluca|MX||19.32|-98.88
izmir|TR||38.41|27.14;izmit|TR||40.76|29.93;iztacalco|MX||19.4|-99.1;iztapalapa|MX||19.36|-99.06;jabalpur|IN||23.17|79.95;jaboatao|BR||-8.18|-35
jacksonville|US|FL|30.33|-81.66;jackson|US|MS|32.3|-90.18;jaipur|IN||26.92|75.79;jakarta|ID||-6.21|106.85;jalandhar|IN||31.33|75.58;jamaica|US|NY|40.69|-73.81
jeddah|SA||21.49|39.19;jeonju|KR||35.82|127.15;jerez de la frontera|ES||36.69|-6.14;jersey city|US|NJ|40.73|-74.08;jerusalem|IL||31.77|35.22;jieyang|CN||23.54|116.37
jilin|CN||43.85|126.56;jinan|CN||36.67|117;jiutepec|MX||18.88|-99.18;jodhpur|IN||26.27|73.01;johannesburg|ZA||-26.2|28.04;johor bahru|MY||1.47|103.76
joliet|US|IL|41.53|-88.08;jos|NG||9.93|8.89;juarez|MX||31.72|-106.46;jupiter|US|FL|26.93|-80.09;kabul|AF||34.53|69.17;kaduna|NG||10.53|7.44;kahramanmaras|TR||37.58|36.93
kahriz|IR||34.38|47.06;kaifeng|CN||34.8|114.31;kalyan|IN||19.24|73.14;kamianske|UA||48.51|34.6;kampala|UG||0.32|32.58;kampung baru subang|MY||3.15|101.53;kano|NG||12|8.52
kanpur|IN||26.47|80.35;kansas city|US|KS|39.11|-94.63;kansas city|US|MO|39.1|-94.58;kaohsiung|TW||22.62|120.31;karabaglar|TR||38.37|27.14;karachi|PK||24.86|67.01
karaj|IR||35.83|50.99;karaman|TR||37.18|33.22;karlsruhe|DE||49.01|8.4;kassel|DE||51.32|9.5;kathmandu|NP||27.7|85.32;katowice|PL||50.26|19.03;kawasaki|JP||35.52|139.72
kayseri|TR||38.73|35.49;kazan|RU||55.79|49.12;kelowna|CA||49.88|-119.49;kent|US|WA|47.38|-122.23;kerch|UA||45.36|36.48;kharkiv|UA||49.98|36.25;khartoum|SD||15.55|32.53
kherson|UA||46.66|32.62;khmelnytskyi|UA||49.42|27;khulna|BD||22.81|89.56;kielce|PL||50.87|20.63;kiel|DE||54.32|10.13;kigali|RW||-1.95|30.06;killeen|US|TX|31.12|-97.73
kingston upon hull|GB||53.74|-0.34;kingston|JM||18|-76.79;kinshasa|CD||-4.33|15.31;kitakyushu|JP||33.85|130.85;kitchener|CA||43.43|-80.51;klang|MY||3.04|101.44
knoxville|US|TN|35.96|-83.92;kobenhavn|DK||55.68|12.57;kobe|JP||34.69|135.18;kolkata|IN||22.56|88.36;koln|DE||50.93|6.95;konya|TR||37.87|32.48;kosice|SK||48.71|21.26
kota bharu|MY||6.12|102.24;kota|IN||25.18|75.84;kowloon|HK||22.32|114.18;kragujevac|RS||44.02|20.92;krakow|PL||50.06|19.94;kramatorsk|UA||48.72|37.56
krasnoyarsk|RU||56.02|92.87;krefeld|DE||51.34|6.55;kremenchuk|UA||49.07|33.42;kropyvnytskyi|UA||48.51|32.26;kryvyi rih|UA||47.91|33.38;kuala lumpur|MY||3.14|101.69
kumasi|GH||6.69|-1.62;kunming|CN||25.04|102.72;kunshan|CN||31.38|120.95;kutahya|TR||39.42|29.98;kyiv|UA||50.45|30.52;kyoto|JP||35.02|135.75;kırıkkale|TR||39.85|33.51
kızıltepe|TR||37.19|40.58;la laguna|ES||28.49|-16.32;la paz|BO||-16.5|-68.15;la paz|MX||24.14|-110.3;ladner|CA||49.09|-123.08;lafayette|US|LA|30.22|-92.02
lagos|NG||6.45|3.39;lahore|PK||31.56|74.35;lakeland|US|FL|28.04|-81.95;lakewood|US|CO|39.7|-105.08;lancaster|US|CA|34.7|-118.14;landover|US|MD|38.93|-76.9
langfang|CN||39.51|116.69;lankaran|AZ||38.75|48.85;lanzhou|CN||36.06|103.84;laredo|US|TX|27.51|-99.51;larisa|GR||39.64|22.42;las palmas de gran canaria|ES||28.1|-15.41
las vegas|US|NV|36.17|-115.14;laval|CA||45.57|-73.69;le havre|FR||49.49|0.11;le mans|FR||48|0.2;leeds|GB||53.8|-1.55;leganes|ES||40.33|-3.76;leicester|GB||52.64|-1.13
leipzig|DE||51.34|12.37;lens|FR||50.43|2.83;leon de los aldama|MX||21.13|-101.67;leon|ES||42.6|-5.57;leverkusen|DE||51.03|6.98;levis|CA||46.8|-71.18
lexington fayette|US|KY|38.05|-84.46;lexington|US|KY|37.99|-84.48;lhospitalet de llobregat|ES||41.36|2.1;liege|BE||50.63|5.57;lijiang|CN||26.87|100.22;lille|FR||50.63|3.06
limassol|CY||34.68|33.04;lima|PE||-12.04|-77.03;limoges|FR||45.83|1.25;lincoln|US|NE|40.8|-96.67;linz|AT||48.31|14.29;lisboa|PT||38.72|-9.13;lisbon|PT||38.72|-9.13
little rock|US|AR|34.75|-92.29;liverpool|GB||53.41|-2.98;livorno|IT||43.54|10.33;ljubljana|SI||46.05|14.51;lleida|ES||41.62|0.62;logan city|AU||-27.64|153.11
logrono|ES||42.47|-2.45;lome|TG||6.13|1.22;london|CA||42.98|-81.23;london|GB||51.51|-0.13;long beach|US|CA|33.77|-118.19;longueuil|CA||45.53|-73.52
los angeles|US|CA|34.05|-118.24;los mochis|MX||25.79|-109;louisville|US|KY|38.25|-85.76;luanda|AO||-8.84|13.23;lubbock|US|TX|33.58|-101.86;lubeck|DE||53.87|10.69
lublin|PL||51.25|22.57;lubumbashi|CD||-11.66|27.48;lucknow|IN||26.84|80.92;ludhiana|IN||30.91|75.85;ludwigshafen am rhein|DE||49.48|8.45;luhansk|UA||48.57|39.32
luoyang|CN||34.68|112.45;lusaka|ZM||-15.41|28.29;luton|GB||51.88|-0.42;lutsk|UA||50.76|25.34;lviv|UA||49.84|24.02;lyon|FR||45.75|4.85;maastricht|NL||50.85|5.69
maceio|BR||-9.67|-35.74;madison|US|WI|43.07|-89.4;madrid|ES||40.42|-3.7;madurai|IN||9.92|78.12;magdalena contreras|MX||19.33|-99.21;magdeburg|DE||52.13|11.63
maiduguri|NG||11.85|13.16;mainz|DE||49.98|8.28;makassar|ID||-5.15|119.43;makiyivka|UA||48.05|37.93;malaga|ES||36.72|-4.42;malang|ID||-7.98|112.63;malatya|TR||38.35|38.32
malingao|PH||7.16|124.47;malmo|SE||55.61|13;maltepe|TR||40.94|29.16;managua|NI||12.13|-86.25;manaus|BR||-3.1|-60.02;manchester|GB||53.48|-2.24;mandalay|MM||21.97|96.08
manhattan|US|NY|40.78|-73.97;manila|PH||14.6|120.98;manisa|TR||38.61|27.43;manises|ES||39.49|-0.46;mannheim|DE||49.49|8.47;mansfield|GB||53.13|-1.2
manzanillo|MX||19.12|-104.34;maputo|MZ||-25.97|32.58;maracaibo|VE||10.67|-71.61;maracay|VE||10.24|-67.59;marbella|ES||36.52|-4.89;mariupol|UA||47.1|37.54
markham|CA||43.87|-79.27;marrakesh|MA||31.63|-8;marseille|FR||43.3|5.38;maryvale|US|AZ|33.5|-112.18;mashhad|IR||36.32|59.57;mataro|ES||41.54|2.44
mazatlan|MX||23.23|-106.41;mbuji mayi|CD||-6.14|23.59;mcallen|US|TX|26.2|-98.23;mckinney|US|TX|33.2|-96.62;meads|US|KY|38.41|-82.71;mecca|SA||21.43|39.83
medan|ID||3.58|98.67;medellin|CO||6.25|-75.56;medina|SA||24.47|39.61;meerut|IN||28.98|77.71;melbourne|AU||-37.81|144.96;melitopol|UA||46.85|35.37
memphis|US|TN|35.15|-90.05;mendoza|AR||-32.89|-68.83;merida|MX||20.98|-89.62;merkezefendi|TR||37.81|29.04;mersin|TR||36.81|34.64;mesa|US|AZ|33.42|-111.82
mesquite|US|TX|32.77|-96.6;messina|IT||38.19|15.55;mestre|IT||45.49|12.25;metairie terrace|US|LA|29.98|-90.16;metairie|US|LA|29.98|-90.15;metz|FR||49.12|6.17
mexicali|MX||32.63|-115.45;mexico city|MX||19.43|-99.13;miami gardens|US|FL|25.94|-80.25;miami|US|FL|25.77|-80.19;middlesbrough|GB||54.58|-1.23;midland|US|TX|32|-102.08
miguel hidalgo|MX||19.43|-99.2;milano|IT||45.46|9.19;milan|IT||45.46|9.19;milton keynes|GB||52.04|-0.76;milwaukee|US|WI|43.04|-87.91;minneapolis|US|MN|44.98|-93.26
minsk|BY||53.9|27.57;miramar|US|FL|25.99|-80.23;miskolc|HU||48.1|20.78;mississauga|CA||43.58|-79.66;mobile|US|AL|30.69|-88.04;modena|IT||44.65|10.93
modesto|US|CA|37.64|-121;mogadishu|SO||2.04|45.34;mokotow|PL||52.19|21.03;mombasa|KE||-4.05|39.66;monaco|MC||43.73|7.42;monchengladbach|DE||51.19|6.44
monclova|MX||26.91|-101.42;monrovia|LR||6.3|-10.8;monterrey|MX||25.68|-100.32;montevideo|UY||-34.9|-56.19;montgomery|US|AL|32.37|-86.3;montpellier|FR||43.61|3.88
montreal|CA||45.51|-73.59;moradabad|IN||28.84|78.78;morelia|MX||19.7|-101.18;moreno valley|US|CA|33.94|-117.23;moscow|RU||55.75|37.62;mostoles|ES||40.32|-3.86
mosul|IQ||36.34|43.12;mulheim|DE||51.43|6.88;multan|PK||30.2|71.48;mumbai|IN||19.07|72.88;munchen|DE||48.14|11.58;munich|DE||48.14|11.58;munster|DE||51.96|7.63
muratpasa|TR||36.89|30.76;murcia|ES||37.99|-1.13;murfreesboro|US|TN|35.85|-86.39;muscat|OM||23.58|58.41;muzaffarabad|PK||34.37|73.47;mykolayiv|UA||46.97|32
mysore|IN||12.3|76.64;nagoya|JP||35.18|136.91;nagpur|IN||21.15|79.08;nairobi|KE||-1.28|36.82;najafgarh|IN||28.61|76.98;nanchang|CN||28.68|115.85;nanchong|CN||30.8|106.08
nanjing|CN||32.06|118.78;nanning|CN||22.82|108.32;nantes|FR||47.22|-1.55;naperville|US|IL|41.79|-88.15;naples|IT||40.85|14.27;napoli|IT||40.85|14.27;narela|IN||28.85|77.09
nashik|IN||20|73.79;nashville|US|TN|36.17|-86.78;natal|BR||-5.79|-35.21;naucalpan de juarez|MX||19.48|-99.24;nay pyi taw|MM||19.75|96.13;ndjamena|TD||12.11|15.04
nepean|CA||45.34|-75.72;neuss|DE||51.2|6.69;new haven|US|CT|41.31|-72.93;new orleans|US|LA|29.95|-90.08;new york city|US|NY|40.71|-74.01;new york|US|NY|40.71|-74.01
newark|US|NJ|40.74|-74.17;newcastle upon tyne|GB||54.97|-1.61;newcastle|AU||-32.93|151.78;newport news|US|VA|37.08|-76.47;newport|GB||51.59|-3;niamey|NE||13.51|2.11
nice|FR||43.7|7.27;nicolas romero|MX||19.64|-99.31;nicosia|CY||35.18|33.36;nijmegen|NL||51.84|5.85;nikopol|UA||47.57|34.4;nimes|FR||43.83|4.36;ningbo|CN||29.88|121.55
nis|RS||43.32|21.9;nizhniy novgorod|RU||56.33|44;nogales|MX||31.31|-110.94;norfolk|US|VA|36.85|-76.29;norman|US|OK|35.22|-97.44;north las vegas|US|NV|36.2|-115.12
north port|US|FL|27.04|-82.24;north stamford|US|CT|41.14|-73.54;north york|CA||43.77|-79.42;northampton|GB||52.25|-0.88;norwich|GB||52.63|1.3;nottingham|GB||52.95|-1.15
nova iguacu|BR||-22.76|-43.45;novi sad|RS||45.25|19.84;novosibirsk|RU||55.04|82.93;nowrangapur|IN||19.23|82.55;nuevo laredo|MX||27.48|-99.52;nuremberg|DE||49.45|11.08
nurnberg|DE||49.45|11.08;oakland|US|CA|37.8|-122.27;oakville|CA||43.45|-79.68;oaxaca|MX||17.07|-96.72;oberhausen|DE||51.48|6.86;oceanside|US|CA|33.2|-117.38
odense|DK||55.4|10.39;odessa|UA||46.48|30.73;ojo de agua|MX||19.68|-99.01;okanagan|CA||50.36|-119.35;oklahoma city|US|OK|35.47|-97.52;olathe|US|KS|38.88|-94.82
oldenburg|DE||53.14|8.21;olsztyn|PL||53.78|20.49;omaha|US|NE|41.26|-95.94;omdurman|SD||15.64|32.48;omsk|RU||54.99|73.37;ontario|US|CA|34.06|-117.65;opole|PL||50.67|17.93
oradea|RO||47.05|21.92;orange|US|CA|33.79|-117.85;orchard park|US|NY|42.77|-78.74;ordos|CN||39.61|109.78;orizaba|MX||18.85|-97.1;orlando|US|FL|28.54|-81.38
orleans|FR||47.9|1.9;osaka|JP||34.69|135.5;oshawa|CA||43.9|-78.85;oslo|NO||59.91|10.75;osmaniye|TR||37.07|36.25;osnabruck|DE||52.27|8.05;ostrava|CZ||49.83|18.28
ottawa|CA||45.41|-75.7;ouagadougou|BF||12.37|-1.53;oulu|FI||65.01|25.47;overland park|US|KS|38.98|-94.67;oviedo|ES||43.36|-5.84;oxford|GB||51.75|-1.26
oxnard|US|CA|34.2|-119.18;oyo|NG||7.85|3.93;pachuca de soto|MX||20.12|-98.73;padang|ID||-0.95|100.35;paderborn|DE||51.72|8.75;padova|IT||45.41|11.89
palembang|ID||-2.92|104.75;palermo|IT||38.13|13.34;palm beach|US|FL|26.71|-80.04;palma|ES||39.57|2.65;palmdale|US|CA|34.58|-118.12;pamplona|ES||42.82|-1.64
paradise|US|NV|36.1|-115.15;paris|FR||48.85|2.35;parma|IT||44.8|10.33;pasadena|US|CA|34.15|-118.14;pasadena|US|TX|29.69|-95.21;pasragad branch|IR||34.78|48.47
paterson|US|NJ|40.92|-74.17;patna|IN||25.59|85.14;patra|GR||38.24|21.73;pecs|HU||46.07|18.23;pekanbaru|ID||0.52|101.44;pembroke pines|US|FL|26|-80.22
peoria|US|AZ|33.58|-112.24;peristeri|GR||38.02|23.69;perm|RU||58.01|56.25;perth|AU||-31.95|115.86;perugia|IT||43.11|12.39;peshawar|PK||34.01|71.58
peterborough|GB||52.57|-0.25;philadelphia|US|PA|39.95|-75.16;phnom penh|KH||11.56|104.92;phoenix|US|AZ|33.45|-112.07;piedras negras|MX||28.7|-100.52
pietermaritzburg|ZA||-29.62|30.39;pikine|SN||14.76|-17.39;pilsen|CZ||49.75|13.38;pimpri|IN||18.62|73.81;pingdingshan|CN||33.74|113.3;piraeus|GR||37.94|23.65
pitesti|RO||44.85|24.87;pittsburgh|US|PA|40.44|-80;plano|US|TX|33.02|-96.7;playa del carmen|MX||20.63|-87.08;ploiesti|RO||44.95|26.02;plovdiv|BG||42.15|24.75
plymouth|GB||50.37|-4.14;poltava|UA||49.59|34.54;pomona|US|CA|34.06|-117.75;poole|GB||50.71|-1.98;port au prince|HT||18.54|-72.34;port charlotte|US|FL|26.98|-82.09
port elizabeth|ZA||-33.96|25.61;port harcourt|NG||4.78|7.01;port saint lucie|US|FL|27.29|-80.35;port st lucie|US|FL|27.29|-80.35;portland|US|OR|45.52|-122.68
porto alegre|BR||-30.03|-51.23;porto|PT||41.15|-8.61;portsmouth|GB||50.8|-1.09;potsdam|DE||52.4|13.07;poza rica de hidalgo|MX||20.53|-97.46;poznan|PL||52.41|16.93
praga południe|PL||52.24|21.09;prague|CZ||50.09|14.42;praha|CZ||50.09|14.42;prato|IT||43.88|11.1;preston|GB||53.76|-2.7;pretoria|ZA||-25.74|28.19
providence|US|RI|41.82|-71.41;puebla|MX||19.04|-98.2;puerto vallarta|MX||20.62|-105.23;pune|IN||18.52|73.86;puyang|CN||29.46|119.89;pyongyang|KP||39.03|125.75
płock|PL||52.55|19.71;qingdao|CN||36.06|120.38;qinhuangdao|CN||39.93|119.59;qiqihar|CN||47.34|123.96;qom|IR||34.64|50.88;quebec|CA||46.81|-71.21;queens|US|NY|40.68|-73.84
quetta|PK||30.18|67;quezon city|PH||14.65|121.05;quito|EC||-0.23|-78.52;rabat|MA||34.01|-6.83;radom|PL||51.4|21.15;rahim yar khan|PK||28.42|70.3;rajkot|IN||22.29|70.79
rajshahi|BD||24.37|88.6;raleigh|US|NC|35.77|-78.64;ranchi|IN||23.34|85.31;rancho cucamonga|US|CA|34.11|-117.59;rawalpindi|PK||33.6|73.05;reading|GB||51.46|-0.97
recife|BR||-8.05|-34.88;recklinghausen|DE||51.61|7.2;regensburg|DE||49.02|12.1;reggio calabria|IT||38.11|15.66;reggio emilia|IT||44.7|10.63
reggio nellemilia|IT||44.7|10.63;regina|CA||50.45|-104.62;reims|FR||49.27|4.03;rennes|FR||48.11|-1.67;reno|US|NV|39.53|-119.81;reynosa|MX||26.08|-98.29
richmond hill|CA||43.87|-79.44;richmond|CA||49.17|-123.14;richmond|US|VA|37.55|-77.46;riga|LV||56.95|24.11;rijeka|HR||45.33|14.44;rio de janeiro|BR||-22.91|-43.18
riverside|US|CA|33.95|-117.4;rivne|UA||50.62|26.23;riyadh|SA||24.69|46.72;rochester|US|NY|43.15|-77.62;rockford|US|IL|42.27|-89.09;roma|IT||41.89|12.51
rome|IT||41.89|12.51;rosario|AR||-32.95|-60.64;roseville|US|CA|38.75|-121.29;rostock|DE||54.09|12.14;rostov na donu|RU||47.23|39.72;rotterdam|NL||51.92|4.48
ruda slaska|PL||50.26|18.86;ruse|BG||43.85|25.95;rybnik|PL||50.1|18.54;rzeszow|PL||50.04|22;s hertogenbosch|NL||51.7|5.3;saarbrucken|DE||49.23|7.01;sabadell|ES||41.54|2.11
sacramento|US|CA|38.58|-121.49;saguenay|CA||48.42|-71.07;saint catharines|CA||43.17|-79.24;saint denis|FR||48.94|2.35;saint etienne|FR||45.43|4.39
saint louis|US|MO|38.63|-90.2;saint paul|US|MN|44.94|-93.09;saint petersburg|RU||59.94|30.31;saint petersburg|US|FL|27.77|-82.68;saint peters|GB||51.37|1.42
saint quentin en yvelines|FR||48.77|2.02;saitama|JP||35.91|139.66;sakai|JP||34.58|135.47;salamanca|ES||40.97|-5.66;salamanca|MX||20.57|-101.19;salem|IN||11.65|78.16
salem|US|OR|44.94|-123.04;salerno|IT||40.68|14.79;sale|MA||34.05|-6.8;salinas|US|CA|36.68|-121.66;salt lake city|US|UT|40.76|-111.89;saltillo|MX||25.42|-101.01
salvador|BR||-12.97|-38.51;salzburg|AT||47.8|13.04;samara|RU||53.2|50.15;samsun|TR||41.28|36.34;san antonio|US|TX|29.42|-98.49;san bernardino|US|CA|34.11|-117.29
san cristobal de las casas|MX||16.73|-92.64;san diego|US|CA|32.72|-117.16;san francisco|US|CA|37.77|-122.42;san jose|US|CA|37.34|-121.89;san juan del rio|MX||20.39|-100
san luis potosi|MX||22.15|-100.98;san luis rio colorado|MX||32.46|-114.77;san miguel de tucuman|AR||-26.82|-65.22;san nicolas de los garza|MX||25.74|-100.3
san pablo de las salinas|MX||19.67|-99.09;san pedro garza garcia|MX||25.66|-100.41;san sebastian|ES||43.31|-1.97;sanaa|YE||15.35|44.21;sancaktepe|TR||41|29.23
sandy|US|UT|40.59|-111.88;sanlıurfa|TR||37.17|38.79;sant marti|ES||41.42|2.2;santa ana|US|CA|33.75|-117.87;santa catarina|MX||25.67|-100.46;santa clara|US|CA|37.35|-121.96
santa clarita|US|CA|34.39|-118.54;santa cruz de la sierra|BO||-17.79|-63.18;santa cruz de tenerife|ES||28.47|-16.25;santa maria chimalhuacan|MX||19.42|-98.95
santa rosa|US|CA|38.44|-122.71;santander|ES||43.46|-3.8;santiago de los caballeros|DO||19.45|-70.7;santiago de queretaro|MX||20.59|-100.39;santiago|CL||-33.46|-70.65
santo domingo este|DO||18.49|-69.86;santo domingo oeste|DO||18.5|-70;santo domingo|DO||18.47|-69.89;sao bernardo do campo|BR||-23.69|-46.56;sao luis|BR||-2.53|-44.3
sao paulo|BR||-23.55|-46.64;sapporo|JP||43.07|141.35;sarasota|US|FL|27.34|-82.53;saratov|RU||51.54|46.01;saskatoon|CA||52.13|-106.67;savannah|US|GA|32.08|-81.1
scarborough|CA||43.77|-79.26;scottsdale|US|AZ|33.51|-111.9;seattle|US|WA|47.61|-122.33;semarang|ID||-6.99|110.42;sendai|JP||38.27|140.87;seongnam si|KR||37.44|127.14
seoul|KR||37.57|126.98;sevastopol|UA||44.61|33.52;sevilla|ES||37.38|-5.97;seville|ES||37.38|-5.97;shanghai|CN||31.22|121.46;shangyu|CN||30.02|120.87
shantou|CN||23.37|116.71;sharjah|AE||25.34|55.41;sheepshead bay|US|NY|40.59|-73.94;sheffield|GB||53.38|-1.47;shenyang|CN||41.79|123.43;shenzhen|CN||22.55|114.07
sherbrooke|CA||45.4|-71.9;shijiazhuang|CN||38.04|114.48;shiraz|IR||29.61|52.53;shiyan|CN||32.65|110.78;shizuoka|JP||34.98|138.38;shreveport|US|LA|32.53|-93.75
sibiu|RO||45.8|24.15;simferopol|UA||44.96|34.11;simi valley|US|CA|34.27|-118.78;singapore|SG||1.29|103.85;sinsheim|DE||49.25|8.88;sioux falls|US|SD|43.55|-96.7
sisli|TR||41.06|28.99;sivas|TR||39.75|37.02;siverek|TR||37.76|39.32;slough|GB||51.51|-0.6;sloviansk|UA||48.87|37.62;sofia|BG||42.7|23.32;solapur|IN||17.67|75.91
soledad de graciano sanchez|MX||22.19|-100.94;solingen|DE||51.17|7.08;sollentuna|SE||59.43|17.95;sosnowiec|PL||50.29|19.1;south tangerang|ID||-6.29|106.72
southampton|GB||50.9|-1.4;southend on sea|GB||51.54|0.71;soweto|ZA||-26.27|27.86;split|HR||43.51|16.44;spokane|US|WA|47.66|-117.43;spring valley|US|NV|36.11|-115.25
springfield|US|MA|42.1|-72.59;springfield|US|MO|37.22|-93.3;srinagar|IN||34.09|74.81;srodmiescie|PL||52.23|21.02;stamford|US|CT|41.05|-73.54;stara zagora|BG||42.43|25.64
staten island|US|NY|40.56|-74.14;stavanger|NO||58.97|5.73;sterling heights|US|MI|42.58|-83.03;stockholm|SE||59.33|18.07;stockport|GB||53.41|-2.16
stockton|US|CA|37.96|-121.29;stoke on trent|GB||53|-2.19;strasbourg|FR||48.58|7.75;stuttgart|DE||48.78|9.18;sultanah|SA||24.49|39.59;sultanbeyli|TR||40.96|29.27
sultangazi|TR||41.11|28.87;sumqayıt|AZ||40.59|49.67;sumy|UA||50.92|34.8;sunderland|GB||54.9|-1.38;sunnyvale|US|CA|37.37|-122.04;sunrise manor|US|NV|36.21|-115.07
sunrise|US|FL|26.13|-80.11;surabaya|ID||-7.25|112.75;surat|IN||21.2|72.83;surprise|US|AZ|33.63|-112.33;surrey|CA||49.11|-122.83;sutton|GB||51.35|-0.2
suwon|KR||37.29|127.01;suzhou|CN||31.3|120.6;swansea|GB||51.62|-3.94;swindon|GB||51.56|-1.78;sydney|AU||-33.87|151.21;syevyerodonetsk|UA||48.95|38.49
syracuse|US|NY|43.05|-76.15;szczecin|PL||53.43|14.55;szeged|HU||46.25|20.15;tabriz|IR||38.08|46.29;tacoma|US|WA|47.25|-122.44;taian|CN||36.19|117.12
taichung|TW||24.15|120.68;tainan|TW||22.99|120.21;taipei|TW||25.05|121.53;taiyuan|CN||37.87|112.56;takeo|KH||10.99|104.78;tallahassee|US|FL|30.44|-84.28
tampa|US|FL|27.95|-82.46;tampere|FI||61.5|23.79;tampico|MX||22.29|-97.88;tangerang|ID||-6.18|106.63;tangshan|CN||39.63|118.18;tapachula|MX||14.9|-92.26
taranto|IT||40.46|17.25;targowek|PL||52.29|21.05;targu mures|RO||46.54|24.56;tarragona|ES||41.12|1.25;tarsus|TR||36.92|34.89;tashkent|UZ||41.26|69.22
tbilisi|GE||41.69|44.83;tegucigalpa|HN||14.08|-87.21;tehran|IR||35.69|51.42;tehuacan|MX||18.46|-97.4;tekirdag|TR||40.98|27.51;telford|GB||52.68|-2.45
tempe junction|US|AZ|33.41|-111.94;tempe|US|AZ|33.41|-111.91;tepic|MX||21.51|-104.9;teresina|BR||-5.09|-42.8;ternopil|UA||49.55|25.59;terrassa|ES||41.57|2.02
thane|IN||19.2|72.96;the bronx|US|NY|40.85|-73.87;the hague|NL||52.08|4.3;the woodlands|US|TX|30.16|-95.49;thessaloniki|GR||40.64|22.93;thiruvananthapuram|IN||8.49|76.95
thornton|US|CO|39.87|-104.97;thousand oaks|US|CA|34.17|-118.84;tianjin|CN||39.14|117.18;tianshui|CN||34.58|105.74;tijuana|MX||32.5|-117;tilburg|NL||51.56|5.09
timisoara|RO||45.75|21.23;tiruchirappalli|IN||10.82|78.7;tirunelveli|IN||8.73|77.68;tlahuac|MX||19.29|-99.01;tlalnepantla|MX||19.54|-99.2;tlalpan|MX||19.3|-99.16
tlaquepaque|MX||20.64|-103.29;tokat|TR||40.31|36.55;tokyo|JP||35.69|139.69;toledo|US|OH|41.66|-83.56;toluca|MX||19.29|-99.65;tolyatti|RU||53.53|49.35
tonala|MX||20.62|-103.23;tongshan|CN||34.18|117.16;toowoomba|AU||-27.56|151.95;topeka|US|KS|39.05|-95.68;torino|IT||45.07|7.69;toronto|CA||43.7|-79.42
torrance|US|CA|33.84|-118.34;torreon|MX||25.54|-103.42;torun|PL||53.01|18.6;toulon|FR||43.12|5.93;toulouse|FR||43.6|1.44;tours|FR||47.39|0.7;townsville|AU||-19.27|146.81
toyota stadium|US|TX|33.15|-96.82;trabzon|TR||41.01|39.73;trieste|IT||45.65|13.78;tripoli|LY||32.89|13.19;trondheim|NO||63.43|10.4;trujillo|PE||-8.12|-79.03
tucson|US|AZ|32.22|-110.93;tulsa|US|OK|36.15|-95.99;turin|IT||45.07|7.69;turku|FI||60.45|22.27;tuxtla|MX||16.76|-93.11;tychy|PL||50.14|18.97;ufa|RU||54.74|55.97
ulan bator|MN||47.91|106.88;ulm|DE||48.4|9.99;ulsan|KR||35.54|129.32;umraniye|TR||41.02|29.12;uppsala|SE||59.86|17.64;ursynow|PL||52.15|21.05;uruapan|MX||19.41|-102.06
urumqi|CN||43.8|87.6;usak|TR||38.67|29.41;uskudar|TR||41.02|29.01;utrecht|NL||52.09|5.12;vadodara|IN||22.3|73.21;valencia|ES||39.47|-0.38;valencia|US|CA|34.44|-118.61
valencia|VE||10.16|-68.01;valladolid|ES||41.66|-4.72;vallejo|US|CA|38.1|-122.26;vancouver|CA||49.25|-123.12;vancouver|US|WA|45.64|-122.66;vantaa|FI||60.29|25.04
van|TR||38.49|43.38;varanasi|IN||25.32|83.01;varna|BG||43.22|27.92;vaughan|CA||43.84|-79.5;venezia|IT||45.44|12.33;venice|IT||45.44|12.33;veracruz|MX||19.18|-96.14
verona|IT||45.43|10.98;victoria de durango|MX||24.02|-104.66;victoria|CA||48.44|-123.35;victorville|US|CA|34.54|-117.29;vienna|AT||48.21|16.37;vigo|ES||42.23|-8.72
vijayawada|IN||16.51|80.65;villahermosa|MX||17.99|-92.93;villarreal|ES||39.94|-0.1;villeneuve dascq|FR||50.62|3.17;villeurbanne|FR||45.77|4.88;vinnytsia|UA||49.23|28.48
viransehir|TR||37.22|39.76;virginia beach|US|VA|36.85|-75.98;visakhapatnam|IN||17.68|83.2;visalia|US|CA|36.33|-119.29;vitoria gasteiz|ES||42.85|-2.67
vitoria|ES||42.85|-2.67;volgograd|RU||48.72|44.5;voronezh|RU||51.67|39.18;waco|US|TX|31.55|-97.15;walsall|GB||52.59|-1.98;warren|US|MI|42.49|-83.01
warrington|GB||53.39|-2.58;warsaw|PL||52.23|21.01;warszawa|PL||52.23|21.01;washington heights|US|NY|40.85|-73.94;washington, dc|US|DC|38.9|-77.04
washington|US|DC|38.9|-77.04;watford|GB||51.66|-0.4;wałbrzych|PL||50.77|16.28;wenzhou|CN||28|120.67;west bromwich|GB||52.52|-1.99;west valley city|US|UT|40.69|-112
wichita|US|KS|37.69|-97.34;wien|AT||48.21|16.37;wiesbaden|DE||50.08|8.25;wigan|GB||53.54|-2.64;windsor|CA||42.3|-83.02;winnipeg|CA||49.88|-97.15
winston salem|US|NC|36.1|-80.24;wola|PL||52.24|20.99;wolfsburg|DE||52.42|10.78;wollongong|AU||-34.42|150.89;wolverhampton|GB||52.59|-2.12;worcester|US|MA|42.26|-71.8
wrocław|PL||51.1|17.03;wuhan|CN||30.58|114.27;wuppertal|DE||51.26|7.15;wurzburg|DE||49.79|9.95;wuxi|CN||31.57|120.29;włocławek|PL||52.65|19.07
xalapa de enriquez|MX||19.53|-96.92;xiamen|CN||24.48|118.08;xianyang|CN||34.34|108.7;xian|CN||34.26|108.93;xico|MX||19.27|-98.95;xining|CN||36.63|101.76
xinxiang|CN||35.19|113.8;xinyang|CN||32.12|114.07;xochimilco|MX||19.25|-99.1;xuchang|CN||34.03|113.86;yangon|MM||16.81|96.16;yantai|CN||37.48|121.44;yaounde|CM||3.87|11.52
yekaterinburg|RU||56.85|60.61;yerevan|AM||40.18|44.51;yevlakh|AZ||40.62|47.15;yokohama|JP||35.43|139.65;yonkers|US|NY|40.93|-73.9;yono|JP||35.88|139.63
york|GB||53.96|-1.08;yueyang|CN||29.37|113.09;yunfu|CN||22.93|112.04;zaanstad|NL||52.45|4.81;zabrze|PL||50.32|18.79;zacatecas|MX||22.77|-102.58;zagreb|HR||45.81|15.98
zamora|MX||19.99|-102.28;zapopan|MX||20.72|-103.38;zaporizhia|UA||47.82|35.19;zaragoza|ES||41.66|-0.88;zaria|NG||11.11|7.72;zarqa|JO||32.07|36.09;zemun|RS||44.85|20.4
zeytinburnu|TR||40.99|28.9;zhengzhou|CN||34.76|113.65;zhongshan|CN||21.32|110.57;zhu cheng city|CN||36|119.4;zhumadian|CN||32.98|114.03;zhuzhou|CN||27.83|113.15
zhytomyr|UA||50.26|28.68;zibo|CN||36.79|118.06;zurich|CH||47.37|8.55;łodz|PL||51.77|19.47`;

const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[.’']/g, "").replace(/ø/g, "o").replace(/^st /, "saint ").replace(/[\s-]+/g, " ").trim();
const STATES = Object.fromEntries("al alabama,ak alaska,az arizona,ar arkansas,ca california,co colorado,ct connecticut,de delaware,dc district of columbia,fl florida,ga georgia,hi hawaii,id idaho,il illinois,in indiana,ia iowa,ks kansas,ky kentucky,la louisiana,me maine,md maryland,ma massachusetts,mi michigan,mn minnesota,ms mississippi,mo missouri,mt montana,ne nebraska,nv nevada,nh new hampshire,nj new jersey,nm new mexico,ny new york,nc north carolina,nd north dakota,oh ohio,ok oklahoma,or oregon,pa pennsylvania,ri rhode island,sc south carolina,sd south dakota,tn tennessee,tx texas,ut utah,vt vermont,va virginia,wa washington,wv west virginia,wi wisconsin,wy wyoming"
  .split(",").flatMap(row => [[row.slice(0, 2), row.slice(0, 2).toUpperCase()], [row.slice(3), row.slice(0, 2).toUpperCase()]]));
// Sources write countries their own way; the names below are the ones that are not plain English.
const NAMED = { england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB", "united kingdom": "GB", usa: "US", "united states": "US", czechia: "CZ", "czech republic": "CZ", turkey: "TR", turkiye: "TR", holland: "NL" };
let codes = null;
function countryCode(name) {
  const said = fold(name);
  if (!codes) {
    const names = new Intl.DisplayNames("en", { type: "region" });
    codes = new Map([...new Set(TABLE.split(/[;\n]/).map(row => row.split("|")[1]))].map(code => [fold(names.of(code)), code]));
  }
  return NAMED[said] ?? codes.get(said) ?? "";
}
let index = null;
function rowsOf(name) {
  index ??= TABLE.split(/[;\n]/).reduce((all, row) => {
    const [city, code, region, lat, lon] = row.split("|");
    (all.get(city) ?? all.set(city, []).get(city)).push({ code, region, lat: Number(lat), lon: Number(lon) });
    return all;
  }, new Map());
  return index.get(fold(name)) ?? [];
}
/** Is this a US state, by name or by its two letters? */
export const isState = name => fold(name) in STATES;
/** Every city of that name in the table: { code, region, lat, lon }. `state` keeps those in one US state. */
export function citiesCalled(name, state = "") {
  const region = STATES[fold(state)] ?? "";
  return rowsOf(name).filter(p => !state || p.region === region && region);
}
/** The one city people mean by a bare name, or null when the table holds several or none. */
export function knownCity(name) {
  const found = rowsOf(name), at = found.length > 1 && /^(?:london|birmingham|manchester|cambridge)$/i.test(String(name).trim()) ? found.find(p => p.code === "GB") : found.length === 1 ? found[0] : null;
  return at ? { lat: at.lat, lon: at.lon } : null;
}
const STATE_NAMES = Object.fromEntries(Object.entries(STATES).filter(([name]) => name.length > 2).map(([name, code]) => [code, name]));
/** "paris texas" as "Paris, Texas": the way both sources write a US town. Null when no state is named. */
export function townInState(name) {
  const said = String(name ?? "").trim(), comma = /^([^,]+), *([^,]+)$/.exec(said);
  const [, town, state] = comma ?? [1, 2].map(n => new RegExp(`^(.+?) +(\\S+(?: \\S+){${n - 1}})$`).exec(said)).reverse().find(m => m && isState(m[2]) && (fold(m[2]).length > 2 || citiesCalled(m[1], m[2]).length)) ?? [];
  const code = state && STATES[fold(state)];
  return code ? { town: titled(town), state: titled(STATE_NAMES[code]), code } : null;
}
/** A place name the way it is written: "statue Of liberty" is "Statue of Liberty". */
export const titled = name => String(name ?? "").trim().replace(/\p{L}[\p{L}'’.]*/gu, (word, at) => at && /^(?:of|the|and|in|on|de|del|la|du|da|al|upon)$/i.test(word) ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1));
/** The names an article about a city may have, the likeliest first. */
export function cityArticles(name, at) {
  const town = titled(name), spot = rowsOf(name).find(p => p.lat === at?.lat && p.lon === at?.lon);
  if (fold(name) === "new york" && spot?.region === "NY") return ["New York City"];
  if (spot?.region === "DC") return ["Washington, D.C."];
  const inside = !spot ? "" : spot.code === "US" ? titled(STATE_NAMES[spot.region]) : new Intl.DisplayNames("en", { type: "region" }).of(spot.code);
  return inside ? [town, `${town}, ${inside}`] : [town];
}
/** Every city of these countries, or of the whole table: { name, code, region, lat, lon }. */
export function citiesIn(codes = null) { rowsOf(""); return [...index].flatMap(([name, spots]) => spots.filter(p => !codes || codes.includes(p.code)).map(p => ({ ...p, name }))); }
/** Where a city is, or null when it is not in the table or could be more than
 *  one place. A bare name counts only outside the United States, where so many
 *  cities share one. */
export function cityPlace({ city, state = "", country = "" } = {}) {
  // "Austin, Texas" sometimes arrives as one name.
  const [name, inside] = String(city ?? "").split(/,\s*/), region = STATES[fold(state || inside)] ?? "";
  const land = countryCode(country), from = region && (!land || land === "US") ? "US" : land;
  const found = rowsOf(name).filter(p => (!from || p.code === from) && (from !== "US" || !region || p.region === region));
  return found.length === 1 && (from || found[0].code !== "US") ? { lat: found[0].lat, lon: found[0].lon } : null;
}
