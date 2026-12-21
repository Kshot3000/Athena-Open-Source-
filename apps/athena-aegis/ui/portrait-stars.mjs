// The glow can breathe, but each name and hit target stays fixed.
const tints = ["#ce91ff", "#ffba57", "#56ecff", "#60ffc5", "#ff8ac9", "#88abff"];

export function portraitStars(host, destinations) {
  const stars = document.createElement("div");
  stars.className = "portrait-stars";
  stars.hidden = true;
  stars.setAttribute("role","group");
  stars.setAttribute("aria-label","Star shortcuts");
  const message = document.createElement("span");
  message.className = "star-status";
  message.setAttribute("role","status");
  destinations.forEach(([name,open],i) => {
    const target = document.createElement("button");
    target.className = "star-shortcut";
    target.style.setProperty("--tint",tints[i]);
    target.style.setProperty("--phase",(-1.73*i)+"s");
    target.title = name;
    target.type = "button";
    target.addEventListener("click",() => {
      message.textContent = "";
      if (open() === false) message.textContent = name+" is busy. Try again.";
    });
    target.addEventListener("blur",() => { message.textContent = ""; });
    const light = document.createElement("span");
    light.className = "star-light";
    light.setAttribute("aria-hidden","true");
    const caption = document.createElement("span");
    caption.className = "star-name";
    caption.textContent = name;
    target.append(light,caption);
    stars.append(target);
  });
  stars.append(message);
  host.append(stars);
  return stars;
}
