export function scrollToRoute() {
  const hash = window.location.hash.slice(1);
  const target = hash ? document.getElementById(decodeURIComponent(hash)) :
    ["/login", "/register"].includes(window.location.pathname) && window.matchMedia("(max-width: 720px)").matches
      ? document.getElementById("login-box") : null;
  if (target) target.scrollIntoView({ block: "start" });
  else window.scrollTo(0, 0);
}

export function navigate(to, { replace = false } = {}) {
  window.history[replace ? "replaceState" : "pushState"]({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  requestAnimationFrame(scrollToRoute);
}
