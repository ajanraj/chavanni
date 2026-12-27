import React from "react";
import { RightPanel } from "../shell/RightPanel";

/**
 * The open request: beside the list, or over it where there is room for only one of them. Over the
 * list it uses the panel that holdings open in, with its buttons along the bottom.
 */
export const RequestPane: React.FC<{
  overList: boolean;
  open: boolean;
  /** Names the panel. Beside the list nothing needs naming. */
  title: string;
  onClose: () => void;
  footer: React.ReactNode;
  /** Presses anywhere in the request, to remember it before a link leaves the page. */
  onClick: (e: React.MouseEvent) => void;
  paneRef: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}> = ({ overList, open, title, onClose, footer, onClick, paneRef, children }) =>
  overList ? (
    <RightPanel
      open={open}
      title={title}
      onClose={onClose}
      footer={footer && <div className="space-y-3" onClick={onClick}>{footer}</div>}
    >
      <div ref={paneRef} tabIndex={-1} onClick={onClick} className="rv-pane outline-none">
        {children}
      </div>
    </RightPanel>
  ) : (
    <div ref={paneRef} tabIndex={-1} onClick={onClick} className="rv-pane min-w-0 border-l border-rule pl-6">
      {children}
    </div>
  );
