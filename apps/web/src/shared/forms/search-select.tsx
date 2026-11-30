import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
type Option = { value: string; label: string; search: string };
export function SearchSelect({
  label,
  value,
  options,
  change,
  disabled = false,
  invalid = false,
}: {
  label: string;
  value: string;
  options: Option[];
  change: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation('common');
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const matches = options.filter((option) =>
    option.search.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const shown = matches.slice(0, 50);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function select(next: string) {
    change(next);
    close();
  }
  return (
    <div
      className="search-select"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <span id={`${id}-label`}>{label}</span>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label`}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="listbox"
        aria-invalid={invalid}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          setOpen(!open);
          setSearch('');
          setActive(0);
        }}
      >
        {options.find((option) => option.value === value)?.label ?? t('chooseOption')}
        <span aria-hidden="true">⌄</span>
      </button>
      {open && !disabled && (
        <div className="search-select-menu">
          <input
            autoFocus
            aria-label={t('searchWithin', { label })}
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
            value={search}
            placeholder={t('searchWithin', { label })}
            onChange={(event) => {
              setSearch(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                close();
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive(Math.min(active + 1, shown.length - 1));
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive(Math.max(0, active - 1));
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                if (shown[active]) select(shown[active].value);
              }
            }}
          />
          <div id={id} role="listbox" aria-label={label}>
            {shown.map((option, index) => (
              <button
                type="button"
                role="option"
                id={`${id}-${index}`}
                key={option.value}
                aria-selected={option.value === value}
                className={index === active ? 'is-active' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p role="status">
            {t(matches.length ? 'matchingOptions' : 'noOptions', { count: matches.length })}
          </p>
        </div>
      )}
    </div>
  );
}
