// What a model might write for "make me a tip calculator app", with a bug.
export const tipApp = ({ bug = false, reset = false } = {}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tip Splitter</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#1b3a4b,#0b1622 70%);color:#eef6fa;font:18px/1.4 system-ui}
main{width:min(94vw,440px);padding:28px;border-radius:24px;background:#12283add;box-shadow:0 20px 60px #0008}
h1{margin:0 0 18px;font-size:28px}
label{display:block;margin:14px 0 6px;color:#a9c8d6}
input{width:100%;padding:12px 14px;font-size:20px;border-radius:12px;border:1px solid #3d6173;background:#0b1c29;color:#fff}
.tips{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:18px}
button{padding:12px 0;font-size:18px;border:0;border-radius:12px;background:#24475a;color:#fff;cursor:pointer}
button[aria-pressed=true]{background:#ffce73;color:#1b1503}
output{display:block;margin-top:22px;font-size:40px;font-weight:700;color:#ffce73}
small{color:#a9c8d6}
</style>
</head>
<body>
<main>
<h1>Tip Splitter</h1>
<label for="bill">Bill</label><input id="bill" type="number" min="0" step="0.01" value="64.50">
<label for="people">People</label><input id="people" type="number" min="1" value="2">
<div class="tips" role="group" aria-label="Tip">
<button data-tip="10">10%</button><button data-tip="15">15%</button><button data-tip="20">20%</button><button data-tip="25">25%</button>
</div>
<output id="each"></output><small>each, tip included</small>
${reset ? '<p><button id="reset" style="width:100%">Reset</button></p>\n' : ""}</main>
<script>
const bill = document.getElementById("bill"), people = document.getElementById("people"), each = document.getElementById("each");
let tip = Number(localStorage.getItem("tip") || 20);
function draw() {
  const total = (Number(bill.value) || 0) * (1 + tip / 100);
  each.textContent = "$" + (total / Math.max(1, Number(people.value) || 1)).toFixed(2);
  for (const button of document.querySelectorAll("[data-tip]")) {
    button.setAttribute("aria-pressed", String(Number(button.dataset.tip) === tip));
  }
}
for (const button of document.querySelectorAll("[data-tip]")) {
  button.addEventListener("click", () => {
    tip = Number(button.dataset.tip);
    localStorage.setItem("tip", tip);
    ${bug ? "redraw" : "draw"}();
  });
}
bill.addEventListener("input", draw);
people.addEventListener("input", draw);
${reset ? 'document.getElementById("reset").addEventListener("click", () => { bill.value = ""; people.value = 1; draw(); });\n' : ""}draw();
</script>
</body>
</html>`;
