/**
 * AGREEMENT-1: the words of the user agreement, in one place.
 *
 * The app shows them, and scripts/write-agreement.mjs makes docs/USER_AGREEMENT.md
 * and the website's page from them. After a change of meaning set a new DATED here
 * and VERSION in agreement.mjs: everybody is then asked again. `strong` paragraphs are the ones the law wants
 * to stand out.
 */
export const DATED = "January 1, 2027";
export const TITLE = "Athena User Agreement";

/** What matters most, above the whole text. It is part of no clause and replaces none. */
export const SHORT = Object.freeze([
  "Athena thinks with AI models that other companies made. We did not train them, and we cannot control or check what they say.",
  "She can be wrong, even when she sounds sure. Check anything that matters. She is not a doctor, a lawyer, a financial adviser or an emergency service.",
  "You decide what she does on your device, and you are responsible for how you use her and what she makes.",
  "She is free and comes as she is, without a warranty. As far as the law allows, we are not liable for harm or loss from using her.",
]);

export const SECTIONS = Object.freeze([
  { title: "What this agreement is", text: [
    "This is an agreement between you and the developer of Athena. The developer is one private person, known as Kshot (Kshot3000 on GitHub, kshot9000 on X). Athena Aegis Systems is only the name the developer publishes under. It is not a company.",
    "\"We\" and \"us\" mean the developer and everyone who contributes to Athena. Each of them, as a person, has every protection in this agreement and can rely on it.",
    "\"Athena\" means the official Athena app for Windows and Android, its installer, downloads and updates, and the website athenaaegissystems.com.",
    "You accept this agreement when you tick the box beside the download on the website, when you press \"I agree\" in the app, or when you download or use Athena after it was shown or linked to you. If you do not agree, do not use Athena, and uninstall her.",
  ] },
  { title: "Who may use Athena", text: [
    "You must be at least 18 years old, or an adult where you live if that is older, to accept this agreement. Some of the models she offers are not meant by their makers for anyone under 18.",
    "A child may use Athena only in a child's profile that a parent or guardian has set up. That adult accepts this agreement for the child, watches over the use, and is responsible for it. No filter catches everything.",
  ] },
  { title: "The AI models are made by others", text: [
    "Athena's answers are written by AI models that other companies and people made and published, such as Qwen by Alibaba, Muse Glimmer by Meta, Gemma by Google and gpt-oss by OpenAI. Her voice, hearing and sight also come from models made by others. Each keeps its own licence and its maker's own rules, and you agree to follow them.",
    "We choose which models Athena offers, and we write instructions and checks around them. We did not train them, we do not own them, and we cannot control, predict or read beforehand what they write. What a model says is not our statement, opinion or advice.",
    "You can also add models of your own choice. Some versions were changed by other people so that they refuse almost nothing. They may give false, offensive, illegal or dangerous answers. They are for adults only, and you use them entirely at your own risk.",
  ] },
  { title: "She can be wrong", text: [
    "Athena can make mistakes, leave things out, invent facts, sources and quotes, misunderstand you, or be out of date. This is true of every part of her: answers, sums, translations, summaries, reminders, weather, news, prices, maps and pictures.",
    "Check anything important with a reliable source before you rely on it. Do not let her be the only thing that stands between you and harm, such as the only reminder for a medicine or the only alarm that matters.",
  ] },
  { title: "Not professional advice, and not for emergencies", text: [
    "Nothing from Athena is medical, mental health, legal, financial, tax, safety or other professional advice, and using her makes no doctor, lawyer or adviser relationship. Ask a qualified person before you act on such things, and never put off getting help because of something she said.",
    "Athena cannot call for help and does not watch over you. In an emergency call your local emergency number: 911 in the United States. If you are thinking about harming yourself, call or text 988 in the United States, or your local crisis line.",
    "Do not use her where a mistake could lead to death, injury or serious damage, such as running vehicles, medical devices, weapons or machines.",
  ] },
  { title: "She is software, not a person", text: [
    "Athena is an artificial intelligence. She has a name, a face and a voice, but she is not human, and her words of care are made by a program. She does not replace people, treatment or care.",
  ] },
  { title: "What you do with her is yours", text: [
    "You decide what Athena may read, open, change, send, buy, control or run, and you are responsible for what you allow, ask for or approve, including messages, files, code, websites, connected accounts and smart home devices. Read what she shows you before you approve it.",
    "You are responsible for what you make with her and for having the rights to what you give her. We claim no ownership of either. Things made by AI can resemble other people's work and may not be protected by copyright.",
    "Recording or writing down what other people say needs their consent in many places. Asking for it is up to you.",
    "Prices, odds and market figures are for information only. Athena places no bets and makes no trades for you.",
  ] },
  { title: "What you may not do", text: [
    "Do not use Athena to break the law, to hurt, threaten, stalk, deceive or exploit anyone, to sexualize children, to make weapons or harmful software, to break into systems or accounts, to pretend to be a real person without their permission, or to make decisions about other people that the law does not allow a machine to make.",
  ] },
  { title: "Services of other people", text: [
    "When you ask for news, weather, maps, web searches, downloads and similar things, Athena contacts services that belong to others. They have their own terms and privacy rules. We do not run them, and we are not responsible for what they show, do or stop doing.",
  ] },
  { title: "Your data", text: [
    "Athena runs on your device. We run no Athena cloud and no accounts, and your chats and files are not sent to us. What she sends to other services is listed under Privacy in the app, where you can also keep her offline.",
    "So we cannot restore anything for you. Keep your own copies of whatever you would not want to lose, and protect your device yourself.",
  ] },
  { title: "An early test version, and updates", text: [
    "Athena is an early test version. Parts of her may fail, change or disappear. She looks for updates and can install them by herself, and you can switch that off under Updates. We may stop offering Athena, a model or a feature at any time, and we owe no support or updates.",
  ] },
  { title: "Licences", text: [
    "Athena's own code is open source under the Apache License 2.0. This agreement is about using the official app and takes away none of the rights that licence gives you to the code. Where the two disagree about the code, the licence wins. Parts made by others keep their own licences. The names Athena and Aegis and the character artwork are not covered by the code licence.",
  ] },
  { title: "No warranty", strong: true, text: [
    "ATHENA IS FREE, OPEN SOURCE SOFTWARE BUILT WITH OPEN SOURCE TOOLS AND AI MODELS. SHE IS PROVIDED \"AS IS\" AND \"AS AVAILABLE\", WITH ALL FAULTS. AS FAR AS THE LAW ALLOWS, WE GIVE NO WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTY OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT, ACCURACY, SAFETY OR QUIET ENJOYMENT. WE DO NOT PROMISE THAT ATHENA, ANY AI MODEL OR ANY ANSWER IS CORRECT, SAFE, SECURE, LAWFUL, COMPLETE OR FREE OF ERRORS OR INTERRUPTIONS. YOU USE HER AT YOUR OWN RISK.",
  ] },
  { title: "Limit of our liability", strong: true, text: [
    "AS FAR AS THE LAW ALLOWS, WE ARE NOT LIABLE FOR ANY HARM, LOSS OR DAMAGE THAT COMES FROM ATHENA, FROM AN AI MODEL, FROM ANYTHING A MODEL SAYS, MAKES OR DOES, FROM YOUR RELIANCE ON IT, OR FROM THE SERVICES OF OTHERS. THIS COVERS DIRECT, INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY AND PUNITIVE DAMAGES, LOST DATA, MONEY, PROFIT OR BUSINESS, DAMAGE TO A DEVICE, AND PERSONAL INJURY. IT APPLIES TO EVERY KIND OF CLAIM, INCLUDING CONTRACT, NEGLIGENCE, PRODUCT LIABILITY AND STATUTE, EVEN IF WE WERE TOLD THAT THE HARM WAS POSSIBLE.",
    "IF WE ARE LIABLE ANYWAY, ALL OF US TOGETHER OWE YOU NO MORE THAN THE LARGER OF WHAT YOU PAID US FOR ATHENA AND 50 US DOLLARS, FOR ALL CLAIMS TOGETHER.",
    "THE DEVELOPER IS A PRIVATE PERSON WHO GIVES ATHENA AWAY. AS FAR AS THE LAW ALLOWS, YOU AGREE NOT TO HOLD THE DEVELOPER OR ANY CONTRIBUTOR PERSONALLY LIABLE, AND NOT TO CLAIM THEIR PERSONAL MONEY OR PROPERTY, FOR ANYTHING THESE LIMITS COVER. ATHENA IS OFFERED TO YOU FREE OF CHARGE ONLY BECAUSE YOU ACCEPT THIS.",
  ] },
  { title: "If your use brings a claim against us", text: [
    "If somebody else makes a claim against us because you broke this agreement, broke the law or harmed them while using Athena, you will cover our losses and reasonable legal costs from that claim, as far as the law allows. This does not apply to the part that we caused ourselves.",
  ] },
  { title: "Rights the law gives you", text: [
    "Some places do not allow some of these limits. Nothing here takes away rights that the law does not let you give up, and nothing here limits liability that the law does not let us limit, such as for fraud, for harm done on purpose or, where the law says so, for gross negligence, death or injury. In those places the limits apply as far as they may.",
  ] },
  { title: "If we disagree", text: [
    "Please write to us first at the address below and give us 30 days to sort it out with you.",
    "The laws of the United States and of the state where the developer lives apply, apart from rules that would point to another law, and the courts there decide. If you are a consumer, you keep the protection of the law and the courts of the place where you live when that law says so.",
  ] },
  { title: "Changes and ending", text: [
    "When this agreement changes in an important way, the app shows you the new one and asks you again. You can end it at any time by uninstalling Athena. If you break it, your permission to use the official app under it ends. The parts about models, warranty, liability, claims and disputes continue afterwards.",
  ] },
  { title: "The rest", text: [
    "If a court finds that a part of this agreement does not hold, the rest stays. If we do not enforce something once, we can still do so later. This is the whole agreement between you and us about using the official app. If it is translated, the English text counts, unless the law where you live says otherwise.",
    "Contact: kcaidevelopment@gmail.com",
  ] },
]);
