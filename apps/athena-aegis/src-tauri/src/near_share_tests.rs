use super::*;

struct Side { core: Arc<NearCore>, told: Arc<Mutex<Vec<Told>>>, folder: PathBuf, _dir: tempfile_dir::Dir }
mod tempfile_dir {
    pub struct Dir(pub std::path::PathBuf);
    impl Drop for Dir { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }
}
fn side(name: &'static str) -> Side {
    let dir = std::env::temp_dir().join(format!("athena-near-{}", uuid::Uuid::new_v4()));
    let folder = dir.join("Downloads"); std::fs::create_dir_all(&folder).unwrap();
    let told = Arc::new(Mutex::new(Vec::new())); let kept = told.clone();
    let core = NearCore::new(dir.join("copies"), Into::Folder(folder.clone()), Box::new(move || name.into()), Box::new(move |t| kept.lock().unwrap().push(t)));
    Side { core, told, folder, _dir: tempfile_dir::Dir(dir) }
}
async fn until<T>(side: &Side, find: impl Fn(&Told) -> Option<T>) -> T {
    for _ in 0..400 {
        if let Some(found) = side.told.lock().unwrap().iter().rev().find_map(&find) { return found; }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }
    panic!("never told: {:?}", side.told.lock().unwrap());
}
fn port(side: &Side) -> u16 { side.core.lock().open.as_ref().unwrap().port }
fn give(side: &Side, name: &str, bytes: &[u8]) { side.core.add_piece(None, name, &base64::engine::general_purpose::STANDARD.encode(bytes), true).unwrap(); }
/// Two sides that know each other, without calling into the network the test runs on.
async fn two() -> (Side, Side, String) {
    let (pc, phone) = (side("PC"), side("Kyle's phone"));
    pc.core.open(0).await.unwrap(); phone.core.open(0).await.unwrap();
    pc.core.find_at(port(&phone)).await;
    let id = phone.core.who().await.unwrap().fingerprint.clone();
    assert!(pc.core.devices().iter().any(|d| d.id == id && d.name == "Kyle's phone"));
    (pc, phone, id)
}
fn ask_of(told: &Told) -> Option<(String, Vec<Shown>)> { if let Told::Ask { session, files, .. } = told { Some((session.clone(), files.clone())) } else { None } }
fn came(told: &Told) -> Option<(Vec<String>, usize, bool)> { if let Told::Came { files, failed, stopped, .. } = told { Some((files.iter().map(|f| f.name.clone()).collect(), *failed, *stopped)) } else { None } }

#[tokio::test(flavor = "multi_thread")]
async fn files_cross_whole_after_a_yes_and_never_over_another() {
    let (pc, phone, id) = two().await;
    let large: Vec<u8> = (0..3_000_000u32).map(|n| (n * 31 % 251) as u8).collect();
    give(&pc, "beach.jpg", &large); give(&pc, "notes.txt", b"milk");
    std::fs::write(phone.folder.join("notes.txt"), "mine").unwrap();
    let sending = tokio::spawn({ let core = pc.core.clone(); async move { core.send(&id, None).await } });
    let (session, files) = until(&phone, ask_of).await;
    assert_eq!(files.iter().map(|f| f.name.as_str()).collect::<Vec<_>>(), ["beach.jpg", "notes.txt"]);
    assert_eq!(std::fs::read_dir(&phone.folder).unwrap().count(), 1, "nothing before the yes");
    assert!(!phone.core.answer("another", true));
    assert!(phone.core.answer(&session, true));
    assert_eq!(sending.await.unwrap(), Ok("sent"));
    let (mut names, failed, stopped) = until(&phone, came).await; names.sort();
    assert_eq!((names, failed, stopped), (vec!["beach.jpg".into(), "notes (1).txt".into()], 0, false));
    assert_eq!(std::fs::read(phone.folder.join("beach.jpg")).unwrap(), large);
    assert_eq!(std::fs::read(phone.folder.join("notes.txt")).unwrap(), b"mine");
    assert_eq!(std::fs::read(phone.folder.join("notes (1).txt")).unwrap(), b"milk");
    assert!(pc.told.lock().unwrap().iter().any(|t| matches!(t, Told::Going { done, total } if done == total && *total == 3_000_004)));
    pc.core.close().await; phone.core.close().await;
    assert!(!pc.core.copies.exists(), "the copies made to send are gone");
}

#[tokio::test(flavor = "multi_thread")]
async fn only_pictures_that_were_chosen_or_just_came_can_be_looked_at() {
    let (pc, phone, id) = two().await;
    give(&pc, "beach.jpg", b"sand"); give(&pc, "notes.txt", b"milk");
    let chosen = pc.core.items();
    assert_eq!(pc.core.look(&chosen[0].id).unwrap(), b"sand");
    assert!(pc.core.look(&chosen[1].id).is_err(), "a text is no picture");
    let across = |core: Arc<NearCore>, id: String| tokio::spawn(async move { core.send(&id, None).await });
    let sending = across(pc.core.clone(), id.clone());
    let (session, _) = until(&phone, ask_of).await; assert!(phone.core.answer(&session, true));
    assert_eq!(sending.await.unwrap(), Ok("sent"));
    let kept = |told: &Told| if let Told::Came { files, .. } = told { Some(files.clone()) } else { None };
    let came = until(&phone, kept).await;
    let of = |name: &str| came.iter().find(|f| f.name == name).unwrap().clone();
    assert_eq!((phone.core.look(&of("beach.jpg").id).unwrap(), of("beach.jpg").size), (b"sand".to_vec(), 4));
    assert!(phone.core.look(&of("notes.txt").id).is_err());
    assert!(phone.core.look(phone.folder.join("beach.jpg").to_str().unwrap()).is_err(), "a path opens nothing");
    // The next transfer lets the last one's pictures go, and closing lets go of all.
    phone.told.lock().unwrap().clear();
    let sending = across(pc.core.clone(), id);
    let (session, _) = until(&phone, ask_of).await; assert!(phone.core.answer(&session, true));
    assert_eq!(sending.await.unwrap(), Ok("sent"));
    let again = until(&phone, kept).await;
    assert!(phone.core.look(&of("beach.jpg").id).is_err());
    let picture = again.iter().find(|f| f.name == "beach (1).jpg").unwrap().id.clone();
    assert!(phone.core.look(&picture).is_ok());
    phone.core.close().await; assert!(phone.core.look(&picture).is_err());
    assert!(phone.folder.join("beach.jpg").exists(), "the file itself stays");
    pc.core.close().await;
}

#[tokio::test(flavor = "multi_thread")]
async fn a_no_is_a_no_and_a_closed_page_answers_nobody() {
    let (pc, phone, id) = two().await; give(&pc, "a.txt", b"a");
    let sending = tokio::spawn({ let (core, id) = (pc.core.clone(), id.clone()); async move { core.send(&id, None).await } });
    let (session, _) = until(&phone, ask_of).await;
    phone.core.answer(&session, false);
    assert_eq!(sending.await.unwrap(), Ok("no"));
    phone.core.close().await;
    assert_eq!(pc.core.send(&id, None).await, Ok("lost"));
    assert_eq!(std::fs::read_dir(&phone.folder).unwrap().count(), 0);
    pc.core.close().await;
    assert_eq!(pc.core.send(&id, None).await, Err(CLOSED.into()));
}

#[tokio::test(flavor = "multi_thread")]
async fn the_sender_can_take_it_back_before_the_answer() {
    let (pc, phone, id) = two().await; give(&pc, "a.txt", b"a");
    let sending = tokio::spawn({ let core = pc.core.clone(); async move { core.send(&id, None).await } });
    let (session, _) = until(&phone, ask_of).await;
    pc.core.stop().await;
    assert_eq!(sending.await.unwrap(), Ok("stopped"));
    until(&phone, |t| matches!(t, Told::Gone { session: gone } if *gone == session).then_some(())).await;
    assert!(!phone.core.answer(&session, true));
}

#[tokio::test(flavor = "multi_thread")]
async fn another_device_at_the_same_address_gets_nothing() {
    let (pc, phone, id) = two().await; give(&pc, "secret.txt", b"for the phone only");
    let place = port(&phone); phone.core.close().await;
    let other = side("Kyle's phone"); other.core.open(place).await.unwrap();
    assert_eq!(port(&other), place);
    assert_eq!(pc.core.send(&id, None).await, Ok("lost"));
    assert!(other.told.lock().unwrap().iter().all(|t| ask_of(t).is_none()), "it is not even asked");
}

async fn browser(link: &Link, port: u16, path: &str, body: Option<Vec<u8>>) -> (u16, Vec<u8>) {
    let address = format!("http://127.0.0.1:{port}{}", path.replace("CODE", &link.code));
    let ask = localsend::reqwest::Client::builder().no_proxy().build().unwrap();
    let ask = match body { Some(body) => ask.post(address).body(body), None => ask.get(address) };
    let answer = ask.send().await.unwrap(); (answer.status().as_u16(), answer.bytes().await.unwrap().to_vec())
}
fn link_port(side: &Side) -> u16 { side.core.lock().link.as_ref().unwrap().server.port() }

#[tokio::test(flavor = "multi_thread")]
async fn a_browser_with_the_code_fetches_the_files_and_one_without_it_does_not() {
    if own_address().is_none() { eprintln!("no private network here; links not tested"); return; }
    let pc = side("PC <b>"); pc.core.open(0).await.unwrap();
    assert!(pc.core.link(true, &HashMap::new(), 0).await.is_err(), "nothing chosen yet");
    give(&pc, "beach.jpg", b"photo");
    let link = pc.core.link(true, &HashMap::from([("press".into(), "Drück <i>drauf</i>".into())]), 0).await.unwrap(); let at = link_port(&pc);
    let (status, html) = browser(&link, at, "/", None).await; let html = String::from_utf8(html).unwrap();
    assert!(status == 200 && html.contains("PC &lt;b&gt;") && html.contains("Drück &lt;i&gt;drauf&lt;/i&gt;") && !html.contains("{{") && !html.contains(&link.code) && !html.contains("beach"));
    assert_eq!(browser(&link, at, "/api/localsend/v2/prepare-download", Some(vec![])).await.0, 401);
    assert_eq!(browser(&link, at, "/api/localsend/v2/prepare-download?pin=WRONG2", Some(vec![])).await.0, 401);
    let (status, answer) = browser(&link, at, "/api/localsend/v2/prepare-download?pin=CODE", Some(vec![])).await; assert_eq!(status, 200);
    let answer: serde_json::Value = serde_json::from_slice(&answer).unwrap(); let file = answer["files"].as_object().unwrap().keys().next().unwrap();
    let (status, bytes) = browser(&link, at, &format!("/api/localsend/v2/download?sessionId={}&fileId={file}", answer["sessionId"].as_str().unwrap()), None).await;
    assert_eq!((status, bytes.as_slice()), (200, b"photo".as_slice()));
    until(&pc, |t| matches!(t, Told::Fetched { file } if file == "beach.jpg").then_some(())).await;
    assert_eq!(browser(&link, at, "/api/localsend/v2/prepare-upload?pin=CODE", Some(b"{}".to_vec())).await.0 / 100, 4, "a link that gives takes nothing");
    pc.core.close_link().await;
    assert!(tokio::net::TcpStream::connect(("127.0.0.1", at)).await.is_err(), "closed with the code");
}

#[tokio::test(flavor = "multi_thread")]
async fn a_browser_with_the_code_brings_files_and_guessing_is_shut_out() {
    if own_address().is_none() { eprintln!("no private network here; links not tested"); return; }
    let pc = side("PC"); pc.core.open(0).await.unwrap();
    let link = pc.core.link(false, &HashMap::new(), 0).await.unwrap(); let at = link_port(&pc);
    let offer = serde_json::json!({ "info": { "alias": "Browser", "version": "2.1", "deviceType": "web", "fingerprint": "web-1", "port": 0, "protocol": "http" }, "files": { "0": { "id": "0", "fileName": "..\\..\\Startup\\photo.jpg", "size": 5, "fileType": "image/jpeg" } } }).to_string().into_bytes();
    let (status, answer) = browser(&link, at, "/api/localsend/v2/prepare-upload?pin=CODE", Some(offer.clone())).await; assert_eq!(status, 200);
    let answer: serde_json::Value = serde_json::from_slice(&answer).unwrap();
    let path = format!("/api/localsend/v2/upload?sessionId={}&fileId=0&token={}", answer["sessionId"].as_str().unwrap(), answer["files"]["0"].as_str().unwrap());
    assert_eq!(browser(&link, at, &path, Some(b"photo".to_vec())).await.0, 200);
    let (names, ..) = until(&pc, came).await; assert_eq!(names, ["photo.jpg"]);
    assert_eq!(std::fs::read(pc.folder.join("photo.jpg")).unwrap(), b"photo");
    let mut last = 0; for _ in 0..5 { last = browser(&link, at, "/api/localsend/v2/prepare-upload?pin=GUESS2", Some(offer.clone())).await.0; }
    assert_eq!(last, 429);
    assert_eq!(browser(&link, at, "/api/localsend/v2/prepare-upload?pin=CODE", Some(offer)).await.0, 429, "even the right code, after so many guesses");
    pc.core.close().await;
}

#[test]
fn only_the_owners_network_is_ever_served() {
    for own in ["192.168.1.4", "10.0.0.7", "172.20.1.1", "169.254.3.3", "127.0.0.1", "::ffff:192.168.1.4", "fe80::1", "fd00::5"] { assert!(is_own_network(own.parse().unwrap()), "{own}"); }
    for far in ["8.8.8.8", "100.64.0.1", "172.32.0.1", "::ffff:8.8.8.8", "2001:4860:4860::8888"] { assert!(!is_own_network(far.parse().unwrap()), "{far}"); }
    assert!(host_is_own("fe80::1%3") && !host_is_own("example.com") && !host_is_own(""));
}

#[test]
fn a_name_from_outside_is_only_a_name() {
    for (from, kept) in [("../../etc/passwd", "passwd"), ("C:\\Windows\\a.txt", "a.txt"), ("photo\u{202e}gpj.exe", "photogpj.exe"), (".bashrc", "bashrc"), ("", "untitled"), ("..", "untitled"), ("Déjà vu (1).pdf", "Déjà vu (1).pdf")] { assert_eq!(safe_name(from), kept, "{from:?}"); }
    for odd in ["CON", "nul.txt", "a:b.txt", "x\u{0}.png", "a.exe:hidden"] { let name = safe_name(odd); assert!(filename::is_valid(&name, filename::Rules::Universal), "{odd:?} became {name:?}"); }
    assert!(safe_name(&"a".repeat(900)).len() <= 180 && safe_name(&format!("{}.jpg", "ä".repeat(300))).ends_with(".jpg"));
    assert!(is_program("Setup.EXE") && is_program("a.pdf.lnk") && !is_program("exe") && !is_program("a.pdf"));
}

#[test]
fn a_file_is_handed_over_in_pieces_and_only_while_the_page_is_open() {
    let pc = side("PC");
    assert_eq!(pc.core.add_piece(None, "a.txt", "YQ==", true), Err(CLOSED.into()));
    assert!(pc.core.add_paths(vec![PathBuf::from("/nowhere/at-all.txt")]).is_err());
    let real = pc.folder.join("list.txt"); std::fs::write(&real, "milk").unwrap();
    assert_eq!(pc.core.add_paths(vec![real.clone(), real.clone()]).unwrap().len(), 1);
    let id = pc.core.items()[0].id.clone(); pc.core.remove(&id);
    assert!(pc.core.items().is_empty() && real.exists(), "taken off the list, never off the disk");
}

#[tokio::test(flavor = "multi_thread")]
async fn pieces_join_into_one_file() {
    let pc = side("PC"); pc.core.open(0).await.unwrap();
    let id = pc.core.add_piece(None, "a.txt", "aGFs", false).unwrap();
    assert!(pc.core.items().is_empty(), "not offered before it is whole");
    pc.core.add_piece(Some(id.clone()), "", "bG8=", true).unwrap();
    assert_eq!(pc.core.items(), [Shown { id: id.clone(), name: "a.txt".into(), size: 5, program: false }]);
    assert!(pc.core.add_piece(Some(id.clone()), "", "bG8=", true).is_err(), "closed once it is whole");
    let path = pc.core.lock().items[0].path.clone(); assert_eq!(std::fs::read(&path).unwrap(), b"hallo");
    pc.core.remove(&id); assert!(!path.exists());
    pc.core.close().await;
}

/// For other programs to talk to: a browser (tests/near-browser.mjs) or LocalSend's own command line. ATHENA_NEAR names a
/// folder; what is written there is `open.json`, and the test ends when a file `end` appears.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "waits for another program"]
async fn stand() {
    let folder = PathBuf::from(std::env::var("ATHENA_NEAR").unwrap()); std::fs::create_dir_all(&folder).unwrap();
    let pc = side("Athena stand"); pc.core.open(DEFAULT_PORT).await.unwrap();
    give(&pc, "Beach at sunset.jpg", &vec![7u8; 2_400_000]); give(&pc, "Recipe.pdf", &vec![9u8; 81_000]);
    let mode = std::env::var("ATHENA_NEAR_MODE").unwrap_or_default();
    let link = if mode.is_empty() { None } else { Some(pc.core.link(mode == "give", &HashMap::new(), 0).await.unwrap()) };
    let mut sent = false;
    for _ in 0..600 {
        let devices = pc.core.devices();
        let _ = std::fs::write(folder.join("open.json"), serde_json::json!({ "link": link, "port": port(&pc), "devices": devices, "told": *pc.told.lock().unwrap(), "folder": pc.folder }).to_string());
        let asked = pc.told.lock().unwrap().iter().find_map(ask_of); if let Some((session, _)) = asked { pc.core.answer(&session, true); }
        if let (false, Some(device)) = (sent, devices.first().filter(|_| mode.is_empty())) { sent = true; let end = pc.core.send(&device.id, None).await; std::fs::write(folder.join("sent.txt"), format!("{end:?}")).unwrap(); }
        if folder.join("end").exists() { break; }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    pc.core.close().await;
}
