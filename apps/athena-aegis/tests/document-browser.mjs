import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { openAbility, openPage } from "./open-ability.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

// Photos, text, skills and folders sit behind the "+" beside the prompt.
const addMenu = async (page,name) => {
  await page.locator("#oly-more summary").click();
  await page.locator("#oly-more button",{has:page.getByText(name,{exact:true})}).click();
};
// On the lowest screens the menu has no room for the list of chats (MENU-FITS-1); there the chat is reached without it.
const toChat = async (page,name) => {
  if (await page.locator("#threads").isVisible()) return page.locator("#threads").getByRole("button",{name,exact:true}).click();
  await page.evaluate(name => [...document.querySelectorAll("#threads .thread")].find(node => node.querySelector(".thread-title").textContent === name).click(),name);
};
const browser = await chromium.launch({headless:true});
try {
  // WIDTH=360 runs one of them, so the three can go side by side. Serve ui/ on port 8854 first.
  for (const viewport of [{width:320,height:760},{width:360,height:800},{width:1280,height:800}].filter(({width}) => !process.env.WIDTH || Number(process.env.WIDTH) === width)) {
    const {width,height} = viewport;
    const page=await browser.newPage({viewport,reducedMotion:"reduce"});
    page.setDefaultTimeout(8000);
    await page.goto("http://127.0.0.1:8854/");
    await page.locator("#prompt").fill("What is the revised date?");
    await addMenu(page,"Add text");
    await page.locator("#document-file").setInputFiles({
      name:"dispatch.md",mimeType:"text/plain",buffer:Buffer.from("Old: Monday\nRevised: Friday")
    });
    assert.equal(await page.locator("#document-result").isVisible(), false, "line numbers only for those who ask for them");
    await page.locator("#document-more summary").click();
    await page.getByText("Lines 1–2 of 2.").waitFor();
    await page.getByLabel("Start at line").fill("2");
    await page.getByRole("button",{name:"Put this in my message"}).click();
    const draft=await page.locator("#prompt").inputValue();
    assert.match(draft,/revised date/); assert.match(draft,/dispatch.md/);
    assert.match(draft,/L2 \| Revised: Friday/); assert.doesNotMatch(draft,/Monday/);
    await addMenu(page,"Add text");
    assert.equal(await page.getByRole("textbox",{name:"Your text"}).inputValue(),"");
    await page.getByRole("textbox",{name:"Your text"}).fill("Unsaved scratch");
    await page.locator('#document-close').click();
    assert.equal(await page.locator("#prompt").inputValue(),draft);
    // ADD-TEXT-2: the whole text becomes a document to ask about.
    await addMenu(page,"Add text");
    assert.equal(await page.evaluate(()=>document.activeElement.id),"document-text");
    await page.getByRole("textbox",{name:"Your text"}).fill("The ferry leaves on Friday at nine.");
    assert.equal(await page.locator("#document-note").textContent(),"7 words");
    await page.getByRole("button",{name:"Ask about this text"}).click();
    await page.locator("#attached-document",{hasText:"Pasted text"}).waitFor();
    assert.equal(await page.locator("#prompt").inputValue(),draft);
    await page.getByRole("button",{name:"Stop asking about Pasted text"}).click();
    // So does a long paste, which the box would have cut off. A short one stays in the box.
    const paste = words => page.evaluate(text => {
      const data=new DataTransfer();data.setData("text/plain",text);
      const event=new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true});
      document.getElementById("prompt").dispatchEvent(event);return event.defaultPrevented;
    },words);
    assert.equal(await paste("a short line"),false);
    assert.equal(await page.locator("#attached-document").isVisible(),false);
    assert.equal(await paste("Every word of this counts. ".repeat(800)),true);
    await page.locator("#attached-document",{hasText:"Pasted text"}).waitFor();
    await page.addInitScript(dev => {
      window.requests = [];
      window.reasoningRequests = [];
      window.failNext = false;
      window.deferNext = false;
      window.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
        if (command === "qwen_status") return {
          state:"ready",platform:"windows",model:"Qwen3.8-27B",
          ...(dev ? {runtime_source:"local_server",description:"Connected to the local Qwen server serving the PC model."} : {})
        };
        if (command === "qwen_chat_stream") {
          window.requests.push(args.request.messages);
          window.reasoningRequests.push(args.request.reasoning);
          if (window.failNext) {
            window.failNext = false;
            throw new Error("Local Qwen runtime returned an error");
          }
          if (window.deferNext) {
            window.deferNext = false;
            await new Promise(resolve => { window.finishReply = resolve; });
          }
          return {content:"Local reply"};
        }
      } } };
    }, width === 1280);
    await page.reload();
    // Once Qwen is ready nothing offers to load it.
    await page.waitForFunction(() => /Ready/.test(document.getElementById("sidebar-model").textContent));
    assert.equal(await page.getByRole("button",{name:"Load her model"}).count(),0);
    const openNavigation = async () => {
      const menu = page.locator("#mobile-menu");
      if (await menu.isVisible()) await menu.click();
    };
    const prompt = page.locator("#prompt");
    const send = page.getByRole("button",{name:"Ask",exact:true});
    const menu = page.locator("#mobile-menu");
    if (await menu.isVisible()) {
      assert.equal(await page.locator("#workspace-menu").isVisible(),false);
      await openNavigation();
      assert.equal(await page.locator("#menu-close").evaluate(button => button === document.activeElement),true);
      assert.equal(await page.locator("#workspace-menu").evaluate(menu => menu.scrollTop),0);
      assert.equal(await page.locator("#olympus").evaluate(workspace => workspace.inert),true);
      await page.keyboard.press("Escape");
      assert.equal(await menu.evaluate(button => button === document.activeElement),true);
      await openNavigation();
      await page.locator("#menu-backdrop").click({position:{x:width-8,y:height/2}});
      assert.equal(await menu.getAttribute("aria-expanded"),"false");
      assert.equal(await page.locator("#olympus").evaluate(workspace => workspace.inert),false);
    }
    const submit = async text => {
      await prompt.fill(text);
      await send.click();
      // What was sent is read in the turn after its picture (SEEN-AT-ONCE-1); `fill` before that would take its place.
      await page.waitForFunction(() => document.getElementById("cancel-chat").hidden && !document.getElementById("composer").dataset.sent);
    };

    await openAbility(page,"nav-model");
    const reasoning = page.getByRole("combobox",{name:/Thinking/});
    assert.equal(await reasoning.inputValue(),"low");
    await reasoning.selectOption("high");
    await page.reload();
    await openAbility(page,"nav-model");
    assert.equal(await reasoning.inputValue(),"high");
    await openPage(page,"chat");

    await submit("First chat");
    assert.equal(await page.evaluate(() => window.reasoningRequests[0]),"high");
    await prompt.fill("Draft for the first chat");
    await openNavigation();
    await page.getByRole("button",{name:"New chat"}).click();
    assert.equal(await prompt.inputValue(),"");
    await submit("Second chat");
    await prompt.fill("Draft for the second chat");
    await openNavigation();
    await toChat(page,"First chat");
    assert.equal(await prompt.inputValue(),"Draft for the first chat");
    await openNavigation();
    await toChat(page,"Second chat");
    assert.equal(await prompt.inputValue(),"Draft for the second chat");

    await page.evaluate(() => { window.failNext = true; });
    await submit("  Retriable draft  ");
    assert.equal(await prompt.inputValue(),"  Retriable draft  ");
    assert.equal(await page.getByText("Retriable draft",{exact:true}).count(),0);
    await send.click();
    await page.waitForFunction(() => document.getElementById("cancel-chat").hidden);
    const retry = await page.evaluate(() => window.requests.at(-1));
    assert.equal(retry.filter(message => message.content === "Retriable draft").length,1);
    assert.deepEqual(retry.map(message => message.role),["user","assistant","user"]);

    await openNavigation();
    await page.getByRole("button",{name:"New chat"}).click();
    for (let turn=1;turn<=18;turn++) await submit("Message "+turn);
    assert.equal(await page.locator(".message").count(),36);
    const latest = await page.evaluate(() => window.requests.at(-1));
    // The start of a long chat moves on in steps, so that what the model has read already stays of use.
    assert.ok(latest.length<=31&&latest.length>=21&&latest.length%2===1,`${latest.length} messages`);
    assert.equal(latest[0].content,`Message ${18-(latest.length-1)/2}`);
    assert.equal(latest.at(-1).content,"Message 18");
    const workspace = page.locator("#workspace-body");
    const latestButton = page.getByRole("button",{name:"Latest message"});
    await workspace.evaluate(scroller => { scroller.scrollTop = 0; });
    await latestButton.waitFor();
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("#olympus").getBoundingClientRect();
      const composer = document.querySelector("#composer").getBoundingClientRect();
      const header = document.querySelector(".oly-header").getBoundingClientRect();
      return {composerBottom:composer.bottom, headerTop:header.top,
        documentWidth:document.documentElement.scrollWidth, frameHeight:frame.height};
    });
    assert.equal(layout.documentWidth,width);
    assert.equal(layout.headerTop,0);
    assert.equal(layout.frameHeight,height);
    assert.ok(layout.composerBottom<=height);
    await latestButton.click();
    await latestButton.waitFor({state:"hidden"});
    assert.ok(await workspace.evaluate(scroller =>
      scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<=2));

    await submit("漢".repeat(5000));
    assert.equal((await prompt.inputValue()).length,5000);
    await page.getByText(/This is more than she can read at once/).first().waitFor();
    console.log("Passed conversation drafts, retry and 18-turn history at", width);

    const find = page.getByRole("button",{name:"Find a chat"});
    const search = page.getByRole("dialog",{name:"Chats"});
    const query = search.getByRole("searchbox");
    const openSearch = async () => {
      await openNavigation();
      await find.click();
      await search.waitFor();
      assert.equal(await query.evaluate(input => input === document.activeElement),true);
    };
    if (width===1280) {
      await prompt.focus();
      await page.keyboard.press("Control+f");
      await search.waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await prompt.evaluate(input => input === document.activeElement),true);
    }
    await openSearch();
    await query.fill("漢");
    await search.getByText("No chat has these words.").waitFor();
    await query.fill("MESSAGE 2");
    await query.press("Enter");
    const focusedMessage = page.locator(".message:focus .message-content");
    assert.equal(await focusedMessage.textContent(),"Message 2");
    assert.ok(await workspace.evaluate(scroller =>
      scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop>32));
    await openSearch();
    await query.fill("FIRST CHAT");
    await search.getByRole("button",{name:/First chat.*You/}).click();
    assert.equal(await focusedMessage.textContent(),"First chat");
    assert.equal(await prompt.inputValue(),"Draft for the first chat");
    await openNavigation();
    await toChat(page,"Message 1");
    assert.equal((await prompt.inputValue()).length,5000);
    console.log("Passed session search, keyboard navigation and draft preservation at", width);

    await prompt.fill("");
    await openAbility(page,"nav-skills");
    const skills = page.getByRole("dialog",{name:"Skills"});
    await skills.getByRole("button",{name:/^Risk check/}).click();
    // It stays beside the Ask bar and leaves the draft alone.
    const chip=page.locator("#attached-skill");
    assert.match(await chip.textContent(),/Risk check/);
    assert.equal(await prompt.inputValue(),"");
    await chip.getByRole("button",{name:"Stop using Risk check"}).click();
    assert.equal(await chip.isHidden(),true);
    assert.equal(await page.evaluate(()=>window.requests.length),22);
    await openAbility(page,"nav-skills");
    await skills.getByRole("button",{name:/^Write your own/}).click();
    await skills.getByLabel("Or take it from a Markdown file").setInputFiles({
      name:"SKILL.md", mimeType:"text/markdown", buffer:Buffer.from("---\nname: Standup notes\n---\nExtract blockers.")
    });
    await skills.getByText(/Instructions imported/).waitFor();
    await skills.getByRole("button",{name:"Save on this device"}).click();
    await skills.getByText("Skill saved on this device.").waitFor();
    await page.reload();
    await openAbility(page,"nav-skills");
    await skills.getByRole("button",{name:"Look inside Standup notes"}).click();
    await skills.getByRole("button",{name:"Change it"}).click();
    assert.equal(await skills.getByLabel("How she should work").inputValue(),"Extract blockers.");
    await skills.getByRole("button",{name:"Use it in this chat"}).click();
    assert.match(await chip.textContent(),/Standup notes/);
    assert.equal(await page.evaluate(()=>window.requests.length),0);
    console.log("Passed skills selection, import, local storage and the chip beside the Ask bar at",width);

    await addMenu(page,"Add skill");
    await skills.getByRole("button",{name:"Close skills"}).click();
    // APP-AEGIS-NO-TAB-1: no persona tabs exist; the hero stays Athena's.
    assert.equal(await page.locator("#switch-aegis").count(),0);
    assert.equal(await page.locator("#switch-athena").count(),0);
    assert.match(await page.locator("#hero-portrait").getAttribute("src"),/athena-launch\.webp/);
    await page.evaluate(() => { window.deferNext = true; });
    await prompt.fill("Review a draft plan.");
    await send.click();
    const stop = page.getByRole("button",{name:"Stop",exact:true});
    await stop.waitFor();
    assert.equal(await page.locator("#send-button").isVisible(),false);
    if (width<600) {
      await page.setViewportSize({width,height:370});
      assert.ok((await stop.boundingBox()).y+44<=370);
    }
    await page.evaluate(() => window.finishReply());
    await send.waitFor();
    assert.equal(await stop.isVisible(),false);
    console.log("Passed workspace layout, drawer keyboard handling and composer controls at",width);
    await page.close();
    console.log("Passed local file selection, line citations, draft insertion, cancel and source clearing at",width);
  }
} finally { await browser.close(); }
