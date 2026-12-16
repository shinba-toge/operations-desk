"use client";

import { useRef, useState } from "react";
import { getSuggestions, incomingCount, products, type Product, type Workspace } from "@/domain/operations";
import { supplierName } from "@/domain/supplier-name";
import { ProductPhoto } from "./product-photo";
import { StockCount } from "./stock-count";

export type StockFilter = "all" | "absent" | "reorder" | "incoming";
type Mutate = (update: (workspace: Workspace) => Workspace | null, success: string) => boolean;

const statusOptions: readonly { value: StockFilter; label: string }[] = [
  { value: "all", label: "すべて" },
  { value: "absent", label: "在庫なし" },
  { value: "reorder", label: "補充候補" },
  { value: "incoming", label: "入荷待ち" },
];

const normalize = (value: string) => value.normalize("NFKC").trim().toLocaleLowerCase("ja");
const shelfNames = [...new Set(products.map(product => product.shelf))];

export function Shelf({ workspace, mutate, openPurchases, initialFilter }: {
  workspace: Workspace;
  mutate: Mutate;
  openPurchases: () => void;
  initialFilter: StockFilter;
}) {
  const [query, setQuery] = useState("");
  const [shelf, setShelf] = useState("");
  const [status, setStatus] = useState<StockFilter>(initialFilter);
  const [announcement, setAnnouncement] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const statusFilter = useRef<HTMLSelectElement>(null);
  const suggestions = new Map(getSuggestions(workspace).map(item => [item.product.id, item.quantity]));
  const search = normalize(query);
  const items = products.map(product => ({
    product, count: workspace.stock[product.id], incoming: incomingCount(workspace, product.id),
    suggestion: suggestions.get(product.id),
  }));
  const matches = items.filter(({ product, count, incoming, suggestion }) => {
    if (shelf && product.shelf !== shelf) return false;
    if (search && !normalize(`${product.name} ${product.shelf} ${supplierName(product.supplier)}`).includes(search)) return false;
    return status === "all" || (status === "absent" && count === 0) ||
      (status === "reorder" && !!suggestion) || (status === "incoming" && incoming > 0);
  });

  function clear() {
    setQuery("");
    setShelf("");
    setStatus("all");
    setAnnouncement("");
    searchField.current?.focus();
  }

  function handleCountChange(product: Product, count: number) {
    if (status !== "absent" && status !== "reorder") return;
    requestAnimationFrame(() => {
      if (document.getElementById(`product-${product.id}`)) return;
      setAnnouncement(`${product.name}の残数 ${count}${product.unit}。表示条件から外れました。`);
      if (document.activeElement === document.body) statusFilter.current?.focus();
    });
  }

  return <>
    <div className="view-title shelf-title">
      <div><h1>店内の棚</h1><p>{products.length}品目 · {shelfNames.length}つの棚</p></div>
      <button className="button secondary shelf-purchase" type="button" onClick={openPurchases}>補充候補を見る</button>
    </div>
    <div className="catalog-tools">
      <label className="catalog-filter"><span>商品を探す</span>
        <input ref={searchField} value={query} type="search" maxLength={80} placeholder="商品名・仕入先"
          onChange={event => setQuery(event.currentTarget.value)} />
      </label>
      <label className="catalog-filter"><span>棚で絞り込む</span>
        <select value={shelf} onChange={event => setShelf(event.currentTarget.value)}>
          <option value="">すべての棚</option>
          {shelfNames.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label className="catalog-filter"><span>状況</span>
        <select ref={statusFilter} value={status} aria-label="状況" onChange={event => {
          setStatus(event.currentTarget.value as StockFilter);
          setAnnouncement("");
        }}>
          {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <p className="catalog-results" aria-live="polite">{matches.length}品目を表示</p>
      <span className="stock-count-status" role="status">{announcement}</span>
    </div>
    {matches.length === 0 && <p className="catalog-empty">該当する商品がありません。 <button className="text-button" type="button" onClick={clear}>条件をクリア</button></p>}
    {shelfNames.map((name, index) => {
      const rows = matches.filter(item => item.product.shelf === name);
      if (!rows.length) return null;
      return <section key={name} className="catalog-section" aria-labelledby={`shelf-${index}`}>
        <div className="catalog-shelf-title"><h2 id={`shelf-${index}`}>{name}</h2><span>{rows.length}品目</span></div>
        <div className="catalog-rows">
          {rows.map(({ product, count, incoming, suggestion }) => <article className="catalog-item" key={product.id} aria-labelledby={`product-${product.id}`}>
            <ProductPhoto kind={product.photo} className="catalog-photo" />
            <div className="catalog-name">
              <h3 id={`product-${product.id}`}>{product.name}</h3>
              <p>{supplierName(product.supplier)}</p>
            </div>
            <StockCount product={product} count={count} mutate={mutate} onChange={value => handleCountChange(product, value)} />
            <div className="catalog-meta">
              <span>目安 {product.target}{product.unit}</span>
              {count === 0 && <strong>在庫なし</strong>}
              {suggestion !== undefined && <strong>補充候補 {suggestion}{product.unit}</strong>}
              {incoming > 0 && <span>入荷予定 {incoming}{product.unit}</span>}
            </div>
          </article>)}
        </div>
      </section>;
    })}
  </>;
}
