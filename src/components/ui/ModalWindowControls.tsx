// Light mode design reference:
// From Uiverse.io by ozgeozkaraa01
// Dark mode design reference:
// From Uiverse.io by Manish-Tamang
// Adapted for the unified modal system of web-box.
import "./modal.css";

/** Decorative window identity; never focusable or interactive.
 * 窗口装饰标识；不获取焦点，也不模拟最小化或最大化操作。 */
export function ModalWindowControls() {
  return (
    <div className="modal-window-controls" aria-hidden="true">
      <span className="modal-dot modal-dot-red" />
      <span className="modal-dot modal-dot-yellow" />
      <span className="modal-dot modal-dot-green" />
    </div>
  );
}
