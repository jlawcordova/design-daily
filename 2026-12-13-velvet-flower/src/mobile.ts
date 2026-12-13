/**
 * Small screens (a phone held upright, or a short landscape phone).
 *
 * The node graph and the controls panel are sized for a desktop window and
 * cover the whole view on a phone. Here both start closed, and a dock of two
 * buttons opens one at a time: the graph as a full-screen sheet you can pan,
 * the controls as a bottom sheet. On a desktop the dock is not shown and
 * nothing changes (the H / P keys still work everywhere).
 */
export const SMALL = "(max-width: 760px), (max-height: 500px)";

export function mobileDock(opts: {
  panel: HTMLElement;
  pipeline: HTMLElement;
  togglePipeline: (show: boolean) => void;
  panelLabel?: string;
  /** Start with both closed on small screens (false keeps the current state). */
  collapse?: boolean;
}) {
  const { panel, pipeline, togglePipeline } = opts;
  const small = matchMedia(SMALL);
  const dock = document.createElement("nav");
  dock.className = "dock";
  dock.setAttribute("aria-label", "Panels");
  dock.innerHTML =
    `<button type="button" data-open="pipeline">Pipeline</button>` +
    `<button type="button" data-open="panel">${opts.panelLabel ?? "Controls"}</button>`;
  document.body.append(dock);
  const [graphBtn, panelBtn] = dock.querySelectorAll("button");

  const sync = () => {
    graphBtn!.setAttribute("aria-pressed", String(!pipeline.hidden));
    panelBtn!.setAttribute("aria-pressed", String(!panel.hidden));
    document.documentElement.toggleAttribute("data-sheet-open", !pipeline.hidden || !panel.hidden);
  };
  graphBtn!.addEventListener("click", () => {
    const show = pipeline.hidden;
    if (show) panel.hidden = true;
    togglePipeline(show);
  });
  panelBtn!.addEventListener("click", () => {
    const show = panel.hidden;
    if (show && !pipeline.hidden) togglePipeline(false);
    panel.hidden = !show;
  });
  const watch = new MutationObserver(sync);
  watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  watch.observe(pipeline, { attributes: true, attributeFilter: ["hidden"] });

  if (small.matches && opts.collapse !== false) {
    panel.hidden = true;
    togglePipeline(false);
  }
  sync();
  return small.matches;
}
