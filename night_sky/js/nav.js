// Section menu: a slim rail on the left; labels open on hover; the current section is amber.
(function () {
  const S = [["hook", "Start"], ["history", "History of the stars"], ["problem", "The problem"], ["method", "Methodology"],
    ["howfar", "Q1 · How far"], ["further", "Further from the city"], ["types", "Urban · suburban · rural"], ["evolution", "Q2 · The changing sky"],
    ["see", "Q3 · What you want to see"], ["why", "Q4 · Why it matters"], ["solutions", "Q5 · What can be done"], ["flagstaff", "Flagstaff"],
    ["proposals", "What every city could do"], ["closing", "Closing"], ["sources", "Sources"]].filter(([id]) => document.getElementById(id));
  const nav = document.createElement("nav"); nav.className = "rail"; nav.setAttribute("aria-label", "Sections");
  nav.innerHTML = S.map(([id, t]) => `<a href="#${id}" data-id="${id}"><i></i><span>${t}</span></a>`).join("");
  document.body.appendChild(nav);
  nav.addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; e.preventDefault();
    document.getElementById(a.dataset.id).scrollIntoView({ behavior: "smooth", block: "start" }); });
  const links = new Map([...nav.querySelectorAll("a")].map(a => [a.dataset.id, a]));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove("on")); links.get(e.target.id)?.classList.add("on"); } }),
    { rootMargin: "-45% 0px -50% 0px" });
  S.forEach(([id]) => io.observe(document.getElementById(id)));
})();
