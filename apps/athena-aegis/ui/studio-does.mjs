/**
 * What the Studio does when it is talked to in the chat: the sentence is read in studio-real.mjs and studio-talk.mjs,
 * here it is done, and the answer stands in the chat. Read with quick-answers.mjs, after the home screen.
 */
import { handout, studioReal, studioStart, workPaper } from "./studio-real.mjs";
import { herself } from "./studio-source.mjs";
import { keepsWork, pictureNext, piecesNext, sheetNext } from "./studio-talk.mjs";

/** @param {object} app what the app lends: its state, the Studio, and how an answer is written down */
export function studioTalking(app) {
  const { state, studio, $, answerLocally, persistConversations, renderAll, handleStudioRequest, handleGraphRequest, mustBeQuiet, voiceAvailable, ownerNameFromNotes, saysYes, copyAnswer, printSheet, renderMarkdown, room } = app;
  const studioLately = new WeakMap();
  const studioWriting=work=>`I'm still writing “${work.title||"it"}”. Say that again when it is done, or “stop”.`;
  /** What the page of the Studio does when it is said in the chat (studio-real.mjs). @returns false when it can't */
  function studioDoes(wish,content,t,options){
    const work=studio.work,tell=(words,keep,more=options)=>{answerLocally(t,content,words,"studio",more);if(keep)studioLately.set(t.messages.at(-1),keep);return true;};
    const later=(start,made,good,bad)=>{tell(start);const message=t.messages.at(-1);void made.then(done=>{message.content=done?good():`${bad} ${herself(studio.status)}`;message.ts=new Date();persistConversations();renderAll();});return true;};
    const anew=(kind,brief,more={})=>state.model.state==="ready"&&!state.readingDocument&&!state.recapping?handleStudioRequest({kind,brief,count:0,...more},content,t,options):tell("My model is not ready yet. Say it again in a moment.");
    if(wish.answer!==undefined){
      if(wish.set){const before=work.kind==="sheet"?work.pieces[0].sheet.rows[0].length:0;if(!studio.revise({...wish.set,...(wish.at!==undefined?{at:wish.at}:{})},"Changed. Say “undo” to take it back."))return false;const head=work.kind==="sheet"?work.pieces[0].sheet.rows[0]:[];if(head.length>before)wish={...wish,column:head.at(-1)};}
      else if(wish.do==="go")studio.real(wish);else if(wish.then==="open")studio.real({do:"open"});
      return tell(wish.answer,{look:!!wish.look,column:wish.column,went:wish.do==="go",fresh:/^I added a last/.test(wish.answer)});
    }
    if(wish.change&&!wish.do){if(state.model.state!=="ready"||state.recapping)return false;const made=studio.change(wish.change,wish.at,wish.layout);return !!made&&later(`I'm changing “${work.title}”.`,made,()=>`I changed “${work.title}”. Look it over in the Studio. Say “undo” and it is as before.`,`The change to “${work.title}” is not finished.`);}
    switch(wish.do){
      case "undo":return studio.undo()&&tell("Taken back.",{look:!!wish.look});
      case "redo":return studio.redo()&&tell("The change is there again.");
      case "save":return tell(studio.file()||`I'm saving “${work.title}”.`);
      case "open":studio.real(wish);return tell(`“${work.title}” is open in the Studio.`);
      case "present":studio.real(wish);return tell("Here are your slides. Press the arrow keys or Next to go on, and Escape to end.",null,{...options,silent:true});
      case "aloud":{if(mustBeQuiet())return tell("The microphone is in use right now. Stop that first, and I read it to you.");if(!voiceAvailable())return tell("My voice is not ready on this device yet. Look under Downloads.");tell(work.kind==="slides"?"I'm presenting. Say or press “Stop talking” to end it.":`I'm reading “${work.title}” to you.`,null,{...options,silent:true});studio.real(wish);return true;}
      case "step":case "go":return studio.real(wish)?tell(wish.by>0?"The next slide.":"The slide before.",{went:true},{...options,silent:true}):tell(wish.by>0?"That was the last slide.":"That is the first slide.");
      case "end":studio.real(wish);return tell("The show is over.",null,{...options,silent:true});
      case "nopicture":return studio.real(wish)&&tell("The picture is off the slide.");
      case "picture":{const made=studio.illustrated(wish.at);return made?later(`I'm painting a picture for slide ${wish.at+2}. That takes a while.`,made,()=>`The picture is on slide ${wish.at+2}. Say “take off the picture” if you don't like it.`,"The picture is not painted."):tell(herself(studio.status)||"There is no room for a picture on it.");}
      case "extend":{const made=studio.extend(wish.about,wish);if(wish.plain)return !!made&&later(`I'm adding “${wish.heading}” to “${work.title}”.`,made,()=>`“${wish.heading}” is in “${work.title}” now.`,"It is not finished.");return !!made&&later(`I'm writing the ${wish.heading.toLowerCase()} for “${work.title}”.`,made,()=>`“${work.title}” has ${wish.first?"a beginning":"an ending"} now: “${wish.heading}”.`,"It is not finished.");}
      case "resume":{const made=studio.run();return later(`I'm writing the rest of “${work.title}”.`,made,()=>`“${work.title}” is finished.`,"It is not finished.");}
      case "twin":{if(!studio.real(wish))return false;if(!wish.change)return tell(`There are two now. This one is “${studio.work.title}”, and the first is under your works in the Studio.`);const made=studio.change(wish.change);return !!made&&later(`I'm writing a second version. “${work.title}” stays as it is.`,made,()=>`“${studio.work.title}” is the new version. The first one is under your works in the Studio.`,"The second version is not finished.");}
      case "again":return anew(work.kind,work.brief,wish.count?{count:wish.count}:{});
      case "new":return anew(work.kind,wish.brief);
      case "turn":{const paper=workPaper(work);return anew(wish.kind,`Make ${wish.kind==="slides"?"slides":"a report"} from “${work.title}”`,{from:{name:`“${work.title}”`,pick:()=>paper.slice(0,Math.min(6000,room()))}});}
      case "handout":{const pieces=handout(work);return studio.take({title:work.title,pieces},work.brief)&&tell(`“${work.title}” is a handout now, with every point and what you say about it. The slides are still in the Studio. Say “print it” or “save it”.`);}
      case "copy":tell("The text is copied.");void Promise.resolve(copyAnswer(workPaper(work))).catch(()=>{const m=t.messages.at(-1);m.content="Copying did not work here. Press Copy text in the Studio.";persistConversations();renderAll();});return true;
      case "writer":case "sheet":{studio.real({do:"open"});const press=[...$("studio").querySelectorAll("[data-studio=tools] button")].find(each=>/Go on in/.test(each.textContent));if(!press||press.disabled)return tell(wish.do==="writer"?"Writer can't open it on this device.":"Spreadsheets can't open it on this device.");tell(wish.do==="writer"?"It is open in Writer.":"It is open in Spreadsheets.");press.click();return true;}
      case "print":case "pdf":{
        if(app.phone)return tell(wish.do==="pdf"?"A PDF of it is made on the PC. Here, say “save it”, open the file, and save it as a PDF from there.":"Printing works on the PC. Here, say “save it”, open the file, and print it from there.");
        const paper=workPaper(work),slides=work.kind==="slides"?" It prints the words of the slides and what to say. For the slides as they look, say “save it” and print them from PowerPoint.":"";
        tell(wish.do==="pdf"?`The print window is open. Choose “Microsoft Print to PDF” as the printer, and press Print.${slides}`:`The print window is open. Choose the printer there and press Print.${slides}`);requestAnimationFrame(()=>printSheet("",renderMarkdown(document,paper)));return true;}
    }
    return false;
  }
  /** @returns true when it was answered, a sentence for the readers after this one, or null */
  function hear(content,said,t,options){
    const last=t.messages.at(-1),lately=studioLately.get(last)??{},work=studio.work;
    if(lately.offer&&/^(?:no|nope|not now|no,? thanks?(?: you)?|never ?mind)[.! ]*$/i.test(said)){answerLocally(t,content,"All right.","",options);return true;}
    if(lately.offer&&(saysYes(said)||/^(?:yes|yeah|sure|ok(?:ay)?|please)[,.! ]+(?:please|do|start|go ahead|make (?:it|them))[.! ]*$|^(?:start|go ahead|do that|make (?:it|them))[.! ]*$/i.test(said)))return lately.offer;
    if(work&&(last?.source==="studio"||studio.isOpen)){
      const here={...studio.here,...lately,near:last?.source==="studio",phone:app.phone,owner:ownerNameFromNotes(state.memory),region:navigator.language},writing=studio.busy;
      if(writing&&/^(?:please )?(?:stop|cancel|never ?mind|stop (?:it|that|writing))[.! ]*$/i.test(said)){studio.stop();answerLocally(t,content,"I stopped. Say “go on”, and I write the rest.","studio",options);return true;}
      const wish=studioReal(content,work,here)??(said!==content?studioReal(said,work,here):null);
      if(wish){
        if(writing){answerLocally(t,content,studioWriting(work),"studio",options);return true;}
        if(typeof wish==="string")return next(wish,t,words=>{answerLocally(t,content,words,"studio",options);return true;})||wish;
        if(wish.hand)return wish.hand;
        if(studioDoes(wish,content,t,options))return true;
      }
    }
    const first=studioStart(said);if(!first)return null;
    if(first.say)return first.say;
    if(first.ask){answerLocally(t,content,first.ask,"",options);studioLately.set(t.messages.at(-1),{offer:first.offer});return true;}
    const {title,rows,formulas=[]}=first.sheet;if(!studio.take({title,kind:"sheet",...first.told?{source:"the figures you gave"}:null,pieces:[{heading:"",covers:"",state:"done",sheet:{rows,formulas}}]},content))return null;
    if(first.told){answerLocally(t,content,first.told,"studio",options);return true;}
    answerLocally(t,content,`“${title}” is ready, with ${rows.length-1} empty lines for ${listOf(rows[0])}. Click a cell to type in it, or say “print it” or “save it”.`,"studio",options);return true;
  }
  const listOf=names=>new Intl.ListFormat("en").format(names);
  /** STUDIO-TALK-1: "make the rent 1400", "what's the total", "make it shorter", about what is in the Studio. */
  function next(content,t,tell){
    const work=studio.work,sheet=work?.kind==="sheet"&&work.pieces[0]?.state==="done"?work.pieces[0].sheet:null;
    if(work&&keepsWork(content))return tell(studio.file()||`I'm saving “${work.title}”.`);
    const brush=work?.kind==="picture"?pictureNext(content):null;
    if(brush){
      if(studio.busy)return tell("I'm still painting. Say it again when it is done.");const painting=work.pieces.some(piece=>piece.state==="done")?studio.repaint(brush):null;if(!painting)return tell(herself(studio.status)||"There is no finished picture to change yet.");
      tell(brush.change?"I'm changing the picture. The one you have stays beside it.":"I'm painting another one. The one you have stays beside it.");const message=t.messages.at(-1);
      void painting.then(done=>{message.content=done?"The new picture is beside the first one in the Studio. Say what else to change, or “save it”.":`The new picture is not painted. ${herself(studio.status)}`;message.ts=new Date();persistConversations();renderAll();});return true;
    }
    if(!work||studio.busy||!sheet&&!["slides","document"].includes(work.kind))return false;
    if(/^(?:please )?(?:undo(?: (?:that|it|the last (?:one|change)))?|(?:take|put) (?:that|it) back)[.! ]*$/i.test(content))return studio.undo()&&tell("Taken back.");
    const wish=sheet?sheetNext(content,{title:work.title,sheet}):piecesNext(content,work);if(!wish)return false;
    if(wish.chart){$("studio").close();void handleGraphRequest({numbers:wish.chart},content,t);return true;}
    if(wish.answer!==undefined){const wide=sheet?.rows[0].length??0;if(wish.sheet||wish.title||wish.drop!==undefined)studio.revise(wish,"Changed. Say “undo” to take it back.");tell(wish.answer);
      // "Add a column for the store", and then "home depot for the boards".
      if(wish.sheet?.rows[0].length>wide)studioLately.set(t.messages.at(-1),{column:wish.sheet.rows[0].at(-1)});return true;}
    if(state.model.state!=="ready"||state.recapping)return false;
    const changing=studio.change(wish.change,sheet?null:wish.at);if(!changing)return false;
    tell(`I'm changing “${work.title}”.`);const message=t.messages.at(-1);
    void changing.then(done=>{message.content=done?`I changed “${work.title}”. Look it over in the Studio. Say “undo” and it is as before.`:`The change to “${work.title}” is not finished. ${herself(studio.status)}`;message.ts=new Date();persistConversations();renderAll();});
    return true;
  }
  return { hear, next };
}
