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

let activeIndex = 0;
let returnCard;
let drag;
let suppressClick = false;
let wrapAnimation;

function wrapIndex(index) {
  return (index + cards.length) % cards.length;
}

function selectCard(index) {
  const selected = wrapIndex(index);
  if (selected === activeIndex) return;

  const direction = selected === wrapIndex(activeIndex + 1) ? 1 : -1;
  const wrappingCard = cards[wrapIndex(activeIndex - direction)];
  const slug = cards[selected].dataset.slug;
  const title = properties[slug].title;
  activeIndex = selected;

  cards.forEach((card, cardIndex) => {
    const active = cardIndex === selected;
    card.dataset.slot = active ? "0" : cardIndex === wrapIndex(selected - 1) ? "-1" : "1";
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

  wrapAnimation?.cancel();
  if (!reducedMotion.matches) {
    wrapAnimation = wrappingCard.animate([
      {opacity: 1},
      {opacity: 0, offset: .19},
      {opacity: 0, offset: .64},
      {opacity: 1}
    ], {duration: 320, easing: "ease-out"});
  }
}

function finishDrag(event) {
  if (event.pointerId !== drag?.id) return;

  const gesture = drag;
  drag = undefined;
  if (!gesture.engaged) return;

  suppressClick = true;
  delete track.dataset.dragging;
  track.style.removeProperty("--drag");

  if (event.type === "pointerup") {
    const distance = event.clientX - gesture.x;
    if (Math.abs(distance) >= 36) selectCard(activeIndex + (distance < 0 ? 1 : -1));
  }
}

function renderPage() {
  const match = /^#alojamiento\/([a-z-]+)$/.exec(window.location.hash);
  const slug = match?.[1];
  const property = Object.hasOwn(properties, slug) ? properties[slug] : undefined;

  if (property) {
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
    document.title = `${property.title} · Isla Serena`;
    window.scrollTo(0, 0);
    detailTitle.focus({preventScroll: true});
    return;
  }

  const wasInDetail = !detail.hidden;
  detail.hidden = true;
  home.hidden = false;
  document.title = "Isla Serena · Alojamientos";
  if (wasInDetail) {
    window.scrollTo(0, 0);
    selectCard(cards.indexOf(returnCard));
    returnCard?.focus({preventScroll: true});
  }
}

cards.forEach((card, index) => {
  card.addEventListener("click", () => {
    if (index === activeIndex) {
      window.location.hash = viewProperty.hash;
    } else {
      selectCard(index);
    }
  });
});

track.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY, engaged: false};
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
    drag.engaged = true;
    track.dataset.dragging = "";
    track.setPointerCapture(event.pointerId);
  }

  const offset = Math.max(-118, Math.min(118, distance * .62));
  track.style.setProperty("--drag", `${offset}px`);
});

track.addEventListener("pointerup", finishDrag);
track.addEventListener("pointercancel", finishDrag);
track.addEventListener("lostpointercapture", finishDrag);

track.addEventListener("click", event => {
  if (suppressClick && event.detail !== 0) {
    event.preventDefault();
    event.stopPropagation();
  }
}, {capture: true});

track.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  selectCard(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
  cards[activeIndex].focus({preventScroll: true});
});

previous.addEventListener("click", () => selectCard(activeIndex - 1));
next.addEventListener("click", () => selectCard(activeIndex + 1));
window.addEventListener("hashchange", renderPage);
renderPage();
