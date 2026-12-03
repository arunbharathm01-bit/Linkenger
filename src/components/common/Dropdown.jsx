import { useState } from 'react';

export default function Dropdown({ trigger, children, align = 'right', panelClassName = 'min-w-48' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((item) => !item)} className="contents">
        {trigger}
      </button>
      {open ? (
        <div className={`surface absolute top-full z-40 mt-2 rounded-xl p-2 ${panelClassName} ${align === 'right' ? 'right-0' : 'left-0'}`} onClick={() => setOpen(false)}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
