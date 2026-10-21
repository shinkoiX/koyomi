// The book's stylesheet (already scoped to .reader-content by the server) is applied through a
// constructed stylesheet, which the page's Content-Security-Policy allows.
// The same policy blocks style attributes, so inline book styles are moved into generated
// classes; page clones then keep them.
window.KoyomiBookStyles = (() => {
  const sheet = new CSSStyleSheet();
  let activeCss = null;
  let classNameByInlineStyle = new Map();
  let inlineSpecificity = "#_";

  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  function apply(css) {
    const nextCss = typeof css === "string" && css.length > 0 ? css : null;

    if (nextCss === activeCss) {
      return;
    }

    activeCss = nextCss;
    classNameByInlineStyle = new Map();
    sheet.replaceSync(nextCss ?? "");
    const countIds = (rules) => Array.from(rules).reduce((maximum, rule) =>
      Math.max(maximum, rule.selectorText?.match(/#/g)?.length ?? 0,
        rule.cssRules ? countIds(rule.cssRules) : 0), 0);
    inlineSpecificity = "#_".repeat(countIds(sheet.cssRules) + 1);
  }

  function hoistInlineStyles(root) {
    if (activeCss === null) {
      return;
    }

    root.querySelectorAll("[style]").forEach((element) => {
      const style = element.getAttribute("style") ?? "";
      element.removeAttribute("style");

      if (!style.trim()) {
        return;
      }

      let className = classNameByInlineStyle.get(style);

      if (!className) {
        className = `koyomi-inline-style-${classNameByInlineStyle.size + 1}`;
        classNameByInlineStyle.set(style, className);
        // Inline declarations outrank every book selector, including selectors with multiple IDs.
        try {
          sheet.insertRule(
            `.reader-content :is(.${className}, ${inlineSpecificity}:not(*)) { ${style} }`,
            sheet.cssRules.length
          );
        } catch {
          // Declarations the engine cannot parse are dropped, as an invalid style attribute would be.
        }
      }

      element.classList.add(className);
    });
  }

  return {apply, hoistInlineStyles};
})();
