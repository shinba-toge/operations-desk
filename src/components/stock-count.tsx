"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { MAX_STOCK, setStock, type Product, type Workspace } from "@/domain/operations";

interface StockCountProps {
  product: Product;
  count: number;
  mutate: (update: (workspace: Workspace) => Workspace | null, success: string) => boolean;
  onChange: (count: number) => void;
}

export function StockCount({ product, count, mutate, onChange }: StockCountProps) {
  const [value, setValue] = useState<string | null>(null);
  const [inputError, setInputError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const statusId = useId();
  const errorId = useId();
  const atMinimum = count === 0;
  const atMaximum = count === MAX_STOCK;

  function adjust(delta: -1 | 1) {
    if ((delta === -1 && atMinimum) || (delta === 1 && atMaximum)) return;
    let nextCount = count;
    if (mutate(workspace => {
      const current = workspace.stock[product.id];
      nextCount = Math.min(MAX_STOCK, Math.max(0, current + delta));
      return setStock(workspace, product.id, nextCount);
    }, "")) onChange(nextCount);
  }

  function begin() {
    setValue(String(count));
    setInputError(false);
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    });
  }

  function finish() {
    setValue(null);
    setInputError(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (value === null || !/^\d{1,4}$/.test(value)) {
      setInputError(true);
      input.current?.focus();
      return;
    }
    const quantity = Number(value);
    if (mutate(workspace => setStock(workspace, product.id, quantity), "")) {
      onChange(quantity);
      finish();
    }
  }

  return (
    <div className="stock-count-control">
      <span className="stock-count-status" id={statusId} role="status" aria-atomic="true">
        {product.name}の残数 {count}{product.unit}
      </span>
      {value === null ? (
        <div className="stock-counter">
          <button className="stock-stepper-button" type="button"
            onClick={() => adjust(-1)} aria-disabled={atMinimum || undefined}
            aria-label={`${product.name}を1${product.unit}減らす`}>
            <span aria-hidden="true">−</span>
          </button>
          <button className="count-button" type="button" ref={trigger} onClick={begin}
            aria-label={`${product.name}の残数を入力`} aria-describedby={statusId}>
            <span>残数 <strong>{count}</strong> {product.unit}</span>
            <span className="count-edit">入力</span>
          </button>
          <button className="stock-stepper-button" type="button"
            onClick={() => adjust(1)} aria-disabled={atMaximum || undefined}
            aria-label={`${product.name}を1${product.unit}増やす`}>
            <span aria-hidden="true">＋</span>
          </button>
        </div>
      ) : (
        <form className="count-form" onSubmit={save} noValidate
          onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); finish(); } }}>
          <input ref={input} type="number" inputMode="numeric" min={0} max={MAX_STOCK} step={1}
            aria-label={`${product.name}の残数`} aria-invalid={inputError || undefined}
            aria-describedby={inputError ? errorId : undefined}
            value={value} onChange={event => { setValue(event.currentTarget.value); setInputError(false); }} />
          <button className="button" type="submit">記録</button>
          <button className="text-button count-cancel" type="button" onClick={finish}>取消</button>
          {inputError && <p className="field-error" role="alert" id={errorId}>0〜9,999の整数を入力してください。</p>}
        </form>
      )}
    </div>
  );
}
