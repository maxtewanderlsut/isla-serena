const properties = {
  "villa-la-calma": {
    place: "Villa · Tauro",
    title: "Villa La Calma",
    description: "Una villa abierta a la luz del sur. Desde el salón se sale a una terraza junto a la piscina, con el paisaje volcánico al fondo.",
    features: ["Piscina privada", "Terraza al aire libre", "Salón con salida al exterior"],
    alt: "Piscina turquesa y terraza de una villa junto al paisaje volcánico"
  },
  "terraza-del-mar": {
    place: "Apartamento · Puerto de Mogán",
    title: "Terraza del Mar",
    description: "Un apartamento junto al Atlántico, con una terraza a la sombra de la buganvilla para desayunar mirando al mar.",
    features: ["Terraza con vistas al mar", "Zona de estar interior", "Comedor al aire libre"],
    alt: "Terraza con buganvillas y vistas al Atlántico desde el salón"
  },
  "casa-arena": {
    place: "Apartamento · Maspalomas",
    title: "Casa Arena",
    description: "Un apartamento luminoso con materiales naturales y un salón que se abre a un jardín de palmeras.",
    features: ["Salón abierto al jardín", "Zona de estar exterior", "Espacios interiores luminosos"],
    alt: "Salón luminoso con ventanales abiertos hacia un jardín de palmeras"
  }
};

const home = document.querySelector("#home");
const detail = document.querySelector("#detail");
const detailTitle = document.querySelector("#detail-title");
const detailImage = document.querySelector("#detail-image");
const detailFeatures = document.querySelector("#detail-features");
const track = document.querySelector("#track");
const cards = [...track.querySelectorAll(".card")];
const viewProperty = document.querySelector("#view-property");
const selectionStatus = document.querySelector("#selection-status");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const brandName = "Alojamientos Ohasis";

let selectedTurn = 0;
let position = 0;
let returnCard;
let drag;
let suppressClick = false;
let motionFrame;
let cueFrame;
let wheelGesture;
let wheelEnd;

function wrapIndex(index) {
  return ((index % cards.length) + cards.length) % cards.length;
}

function renderOrbit(turn) {
  position = turn;
  cards.forEach((card, index) => {
    const slot = wrapIndex(index - turn + 1) - 1;
    const front = slot <= 1;
    const angle = front ? slot * Math.PI / 2 : (slot - 1) * Math.PI / (cards.length - 2);
    const arc = front ? 0 : Math.sin(angle);
    const offset = front ? Math.sin(angle) : Math.cos(angle);
    const depth = front ? Math.abs(slot) : 1 + .26 * arc;
    card.style.setProperty("--offset", offset);
    card.style.setProperty("--arc", arc);
    card.style.setProperty("--depth", depth);
    card.style.setProperty("--caption-detail", Math.max(0, 1 - depth * 2.4));
    card.style.setProperty("--layer", front ? 2 + Math.round(100 * (1 - depth)) : 1);
  });
}

function showSwipeCue() {
  if (home.hidden || reducedMotion.matches) return;

  const startsAt = performance.now() + 260;
  const duration = 690;
  function bounceRight(now) {
    const progress = Math.min(1, (now - startsAt) / duration);
    if (progress >= 1) {
      cueFrame = undefined;
      renderOrbit(selectedTurn);
      return;
    }

    if (progress > 0) {
      const shift = .105 * Math.sin(Math.PI * progress) ** 2;
      renderOrbit(selectedTurn - shift);
    }
    cueFrame = requestAnimationFrame(bounceRight);
  }
  cueFrame = requestAnimationFrame(bounceRight);
}

function cancelSwipeCue() {
  if (cueFrame === undefined) return;
  cancelAnimationFrame(cueFrame);
  cueFrame = undefined;
  renderOrbit(selectedTurn);
}

function setSelection(turn) {
  const selected = wrapIndex(turn);
  const previousSelection = wrapIndex(selectedTurn);
  selectedTurn = turn;
  if (selected === previousSelection) return;
  const slug = cards[selected].dataset.slug;
  const title = properties[slug].title;

  cards.forEach((card, cardIndex) => {
    const active = cardIndex === selected;
    if (active) {
      card.setAttribute("aria-current", "true");
    } else {
      card.removeAttribute("aria-current");
    }
    const cardTitle = properties[card.dataset.slug].title;
    card.setAttribute("aria-label", active ? `Ver ficha de ${cardTitle}` : `Seleccionar ${cardTitle}`);
  });

  viewProperty.href = `#alojamiento/${slug}`;
  viewProperty.setAttribute("aria-label", `Ver alojamiento: ${title}`);
  selectionStatus.textContent = `${title} seleccionado`;
}

function settleAt(turn, velocity = 0, immediate = false) {
  cancelSwipeCue();
  clearTimeout(wheelEnd);
  wheelGesture = undefined;
  cancelAnimationFrame(motionFrame);
  setSelection(turn);
  const start = position;
  const distance = turn - start;
  if (immediate || reducedMotion.matches || Math.abs(distance) < .001) {
    renderOrbit(turn);
    return;
  }

  const duration = Math.min(420, 230 + Math.abs(distance) * 145);
  const momentum = Math.max(0, Math.min(2.4, velocity * duration / distance));
  const startedAt = performance.now();
  function easeIntoPlace(now) {
    const t = Math.min(1, (now - startedAt) / duration);
    const progress = t * t * (3 - 2 * t) + momentum * t * (1 - t) ** 2;
    renderOrbit(start + distance * progress);
    if (t < 1) motionFrame = requestAnimationFrame(easeIntoPlace);
  }
  motionFrame = requestAnimationFrame(easeIntoPlace);
}

function turnForCard(index) {
  const forward = wrapIndex(index - selectedTurn);
  return selectedTurn + (forward <= cards.length / 2 ? forward : forward - cards.length);
}

function followFinger(event, gesture) {
  const distance = event.clientX - gesture.x;
  renderOrbit(gesture.origin - distance / gesture.pixelsPerTurn);
  gesture.samples = gesture.samples.filter(sample => event.timeStamp - sample.time <= 90);
  gesture.samples.push({turn: position, time: event.timeStamp});
}

function snapTarget(origin, glide = 0) {
  const anchor = Math.round(origin);
  const nearest = Math.round(position + glide);
  const travel = position - anchor;
  if (nearest === anchor && Math.abs(origin - anchor) < .08 && Math.abs(travel) >= .16) {
    return anchor + Math.sign(travel);
  }
  return nearest;
}

function finishDrag(event) {
  if (event.pointerId !== drag?.id) return;

  const gesture = drag;
  drag = undefined;
  if (!gesture.engaged) return;

  suppressClick = true;
  delete track.dataset.dragging;

  if (event.type !== "pointerup") {
    settleAt(Math.round(position));
    return;
  }

  followFinger(event, gesture);
  const first = gesture.samples[0];
  const elapsed = event.timeStamp - first.time;
  const velocity = elapsed > 0 ? (position - first.turn) / elapsed : 0;
  const intentional = Math.abs(position - gesture.origin) >= .10;
  const glide = intentional && !reducedMotion.matches ? Math.max(-.40, Math.min(.40, velocity * 130)) : 0;
  settleAt(snapTarget(gesture.origin, glide), velocity);
}

function renderPage() {
  const match = /^#alojamiento\/([a-z-]+)$/.exec(window.location.hash);
  const slug = match?.[1];
  const property = Object.hasOwn(properties, slug) ? properties[slug] : undefined;

  if (property) {
    cancelSwipeCue();
    home.hidden = true;
    detail.hidden = false;
    detailTitle.textContent = property.title;
    document.querySelector("#detail-place").textContent = property.place;
    document.querySelector("#detail-description").textContent = property.description;
    returnCard = cards.find(card => card.dataset.slug === slug);
    detailImage.src = returnCard.querySelector("img").src;
    detailImage.alt = property.alt;
    detailFeatures.replaceChildren(...property.features.map(feature => {
      const item = document.createElement("li");
      item.textContent = feature;
      return item;
    }));
    document.title = `${property.title} · ${brandName}`;
    window.scrollTo(0, 0);
    detailTitle.focus({preventScroll: true});
    return;
  }

  const wasInDetail = !detail.hidden;
  detail.hidden = true;
  home.hidden = false;
  document.title = brandName;
  if (wasInDetail) {
    window.scrollTo(0, 0);
    settleAt(turnForCard(cards.indexOf(returnCard)), 0, true);
    returnCard?.focus({preventScroll: true});
  }
}

cards.forEach((card, index) => {
  card.addEventListener("click", () => {
    if (index === wrapIndex(selectedTurn)) {
      window.location.hash = viewProperty.hash;
    } else {
      settleAt(turnForCard(index));
    }
  });
});

track.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  cancelSwipeCue();
  if (wheelGesture) settleAt(snapTarget(wheelGesture.origin));
  suppressClick = false;
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, engaged: false};
});

track.addEventListener("pointermove", event => {
  if (event.pointerId !== drag?.id) return;
  const distance = event.clientX - drag.x;
  if (!drag.engaged) {
    const vertical = Math.abs(event.clientY - drag.y);
    if (vertical > 8 && vertical > Math.abs(distance)) {
      drag = undefined;
      return;
    }
    if (Math.abs(distance) < 8) return;
    cancelAnimationFrame(motionFrame);
    drag.engaged = true;
    drag.origin = position;
    drag.pixelsPerTurn = track.clientWidth * .56;
    drag.samples = [{turn: position, time: drag.time}];
    track.dataset.dragging = "";
    track.setPointerCapture(event.pointerId);
  }

  followFinger(event, drag);
});

track.addEventListener("pointerup", finishDrag);
track.addEventListener("pointercancel", finishDrag);
track.addEventListener("lostpointercapture", event => {
  // On touch, capture moves from the original card to the track.
  if (event.target === track) finishDrag(event);
});

track.addEventListener("wheel", event => {
  if (event.ctrlKey || drag?.engaged || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  event.preventDefault();
  cancelSwipeCue();
  if (!wheelGesture) {
    cancelAnimationFrame(motionFrame);
    wheelGesture = {origin: position, distance: 0};
  }
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? track.clientWidth : 1;
  wheelGesture.distance += event.deltaX * unit;
  const turns = wheelGesture.distance / (track.clientWidth * .56);
  renderOrbit(wheelGesture.origin + Math.max(-1, Math.min(1, turns)));
  clearTimeout(wheelEnd);
  wheelEnd = setTimeout(() => settleAt(snapTarget(wheelGesture.origin)), 110);
}, {passive: false});

track.addEventListener("click", event => {
  if (suppressClick && event.detail !== 0) {
    event.preventDefault();
    event.stopPropagation();
  }
}, {capture: true});

track.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  settleAt(selectedTurn + (event.key === "ArrowRight" ? 1 : -1));
  cards[wrapIndex(selectedTurn)].focus({preventScroll: true});
});

previous.addEventListener("click", () => settleAt(selectedTurn - 1));
next.addEventListener("click", () => settleAt(selectedTurn + 1));
window.addEventListener("hashchange", renderPage);
renderPage();
showSwipeCue();
