const PROPS: RegExp = /^(width|height|font|font-family|font-size|font-weight|line-height|letter-spacing|padding|padding-top|padding-bottom|padding-left|padding-right|border|border-width|border-style|box-sizing|text-align|text-indent|text-transform|white-space|word-spacing|word-break|word-wrap|overflow-wrap|tab-size|direction)$/;

export function getCaretCoordinates(
  element: HTMLTextAreaElement,
  position: number
): { x: number; y: number } {
  const div = document.createElement("div");
  const style = window.getComputedStyle(element);
  for (let i = 0; i < style.length; i++) {
    const prop = style[i];
    if (PROPS.test(prop)) {
      div.style.setProperty(prop, style.getPropertyValue(prop));
    }
  }
  const rect = element.getBoundingClientRect();
  div.style.position = "absolute";
  div.style.left = rect.left + window.scrollX + "px";
  div.style.top = rect.top + window.scrollY + "px";
  div.style.width = rect.width + "px";
  div.style.height = rect.height + "px";
  div.style.visibility = "hidden";
  div.style.whiteSpace = "pre-wrap";
  div.style.wordWrap = "break-word";
  div.style.overflow = "hidden";

  div.textContent = element.value.substring(0, position);
  const span = document.createElement("span");
  span.textContent = element.value.substring(position) || ".";
  div.appendChild(span);
  document.body.appendChild(div);

  const spanRect = span.getBoundingClientRect();
  const x = spanRect.left - element.scrollLeft;
  const y = spanRect.top - element.scrollTop;

  document.body.removeChild(div);
  return { x, y };
}

export function getGlyphPositions(
  element: HTMLTextAreaElement,
  maxSamples: number = 40
): { x: number; y: number }[] {
  const text = element.value;
  if (!text.trim()) return [];
  const div = document.createElement("div");
  const style = window.getComputedStyle(element);
  for (let i = 0; i < style.length; i++) {
    const prop = style[i];
    if (PROPS.test(prop)) {
      div.style.setProperty(prop, style.getPropertyValue(prop));
    }
  }
  const rect = element.getBoundingClientRect();
  div.style.position = "absolute";
  div.style.left = rect.left + window.scrollX + "px";
  div.style.top = rect.top + window.scrollY + "px";
  div.style.width = rect.width + "px";
  div.style.height = rect.height + "px";
  div.style.visibility = "hidden";
  div.style.whiteSpace = "pre-wrap";
  div.style.wordWrap = "break-word";
  div.style.overflow = "hidden";
  document.body.appendChild(div);

  const positions: { x: number; y: number }[] = [];
  const step = Math.max(1, Math.floor(text.length / maxSamples));
  for (let i = 0; i < text.length; i += step) {
    div.textContent = text.substring(0, i);
    const span = document.createElement("span");
    span.textContent = text.substring(i, i + 1) || ".";
    div.appendChild(span);
    const spanRect = span.getBoundingClientRect();
    positions.push({
      x: spanRect.left - element.scrollLeft,
      y: spanRect.top - element.scrollTop + spanRect.height / 2,
    });
    div.removeChild(span);
  }

  document.body.removeChild(div);
  return positions;
}
