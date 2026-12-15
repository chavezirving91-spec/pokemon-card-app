import { getSet } from "../catalog";
import { formatCardNumber, headlinePrice, isPokemon, isRadiant, orderedVariants, variantLabel } from "../cards";
import { peakPhrase, valueSignal } from "../value";
import { formatApiDate, money } from "../format";
import type { Card, PricePoint } from "../types";
import { Pips } from "./Pips";

function priceText(value: number | null): string {
  return value == null ? "—" : money(value);
}

export function Profile({ card }: { card: Card }) {
  const headline = headlinePrice(card);
  const signal = valueSignal(card);
  const row = headline ? card.tcgplayer?.prices[headline.variant] : undefined;
  const variants = orderedVariants(card);
  const release = formatApiDate(card.set.releaseDate);
  const tcgUpdated = formatApiDate(card.tcgplayer?.updatedAt);
  const cmUpdated = formatApiDate(card.cardmarket?.updatedAt);
  const symbol = getSet(card.set.id)?.symbol;
  const outlier =
    row?.high != null && row.market != null && row.high > row.market * 5 && row.high > 20;
  const updatedBits = [
    tcgUpdated ? `TCGplayer ${tcgUpdated}` : null,
    cmUpdated ? `Cardmarket ${cmUpdated}` : null,
  ].filter(Boolean);

  return (
    <article className="profile">
      <section className="prompt" aria-label="Market price">
        <p className="kicker">Worth right now</p>
        {headline ? (
          <p className="price" data-testid="price">
            {money(headline.amount)}
          </p>
        ) : (
          <p className="price price-missing" data-testid="price">
            No market price
          </p>
        )}
        <p className="price-sub">
          {headline
            ? `TCGplayer ${headline.kind} · ${headline.variantLabel}`
            : "TCGplayer hasn't posted a price for this printing."}
        </p>
        {signal && (signal.tier || signal.sleeper) && (
          <p className="fine" data-testid="peak-price">
            Highest printing · {peakPhrase(signal)}
          </p>
        )}
        {row && (
          <div className="vitals">
            <Vital label="Low" value={priceText(row.low)} />
            <Vital label="Mid" value={priceText(row.mid)} />
            <Vital label="High" value={priceText(row.high)} />
          </div>
        )}
        <p className="fine" data-testid="updated">
          {updatedBits.length > 0 ? `Last updated ${updatedBits.join(" · ")}` : "No update date from the price source."}
        </p>
        {card.cardmarket?.trend != null && (
          <p className="market-line">
            Cardmarket trend <strong>{money(card.cardmarket.trend, "EUR")}</strong>
          </p>
        )}
        {(card.cardmarket?.average != null || card.cardmarket?.low != null || card.cardmarket?.reverseTrend != null) && (
          <p className="fine">
            {[
              card.cardmarket?.average != null ? `Avg ${money(card.cardmarket.average, "EUR")}` : null,
              card.cardmarket?.low != null ? `Low ${money(card.cardmarket.low, "EUR")}` : null,
              card.cardmarket?.reverseTrend != null ? `Reverse ${money(card.cardmarket.reverseTrend, "EUR")}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {outlier && <p className="fine">High is the top asking price, so it can sit well above market.</p>}
      </section>

      <header className="identity">
        <div>
          <h2 data-testid="card-name">{card.name}</h2>
          <p className="subtype">
            {[card.supertype, ...card.subtypes].filter(Boolean).join(" · ")}
            {card.types.length > 0 && (
              <>
                {" "}
                <Pips types={card.types} />
              </>
            )}
          </p>
        </div>
        {card.hp && (
          <p className="hp">
            <strong>{card.hp}</strong>
            <span>HP</span>
          </p>
        )}
      </header>

      <p className="setline">
        {symbol && <img src={symbol} alt="" width={22} height={22} />}
        <span>
          {card.set.name} · {formatCardNumber(card)}
          {card.rarity ? ` · ${card.rarity}` : ""}
        </span>
        {isRadiant(card) && <span className="pill">Radiant Collection</span>}
      </p>
      {card.evolvesFrom && <p className="evolves">Evolves from {card.evolvesFrom}</p>}

      {variants.length > 1 && card.tcgplayer && (
        <section className="block">
          <h3>Printings</h3>
          <div className="variant-table">
            {variants.map((key) => (
              <VariantRow key={key} name={variantLabel(key)} point={card.tcgplayer?.prices[key]} lead={key === headline?.variant} />
            ))}
          </div>
        </section>
      )}

      {card.ancientTrait && (
        <section className="block">
          <h3>Ancient trait · {card.ancientTrait.name}</h3>
          <p>{card.ancientTrait.text}</p>
        </section>
      )}

      {card.abilities.map((ability) => (
        <section className="block" key={ability.name}>
          <h3>
            {ability.type} · {ability.name}
          </h3>
          <p>{ability.text}</p>
        </section>
      ))}

      {card.attacks.length > 0 && (
        <section className="block">
          <h3>Attacks</h3>
          {card.attacks.map((attack) => (
            <div className="attack" key={attack.name}>
              <Pips types={attack.cost} />
              <strong>{attack.name}</strong>
              {attack.damage && <span className="dmg">{attack.damage}</span>}
              {attack.text && <p className="attack-text">{attack.text}</p>}
            </div>
          ))}
        </section>
      )}

      {card.rules.length > 0 && (
        <section className="block">
          <h3>{isPokemon(card) ? "Rule" : "Card text"}</h3>
          {card.rules.map((rule) => (
            <p key={rule}>{rule}</p>
          ))}
        </section>
      )}

      {isPokemon(card) && (
        <section className="combat">
          <div>
            <span>Weakness</span>
            {card.weaknesses.length > 0 ? (
              <strong>
                {card.weaknesses.map((item) => (
                  <span key={item.type} className="combat-item">
                    <Pips types={[item.type]} /> {item.value}
                  </span>
                ))}
              </strong>
            ) : (
              <strong>—</strong>
            )}
          </div>
          <div>
            <span>Resistance</span>
            {card.resistances.length > 0 ? (
              <strong>
                {card.resistances.map((item) => (
                  <span key={item.type} className="combat-item">
                    <Pips types={[item.type]} /> {item.value}
                  </span>
                ))}
              </strong>
            ) : (
              <strong>—</strong>
            )}
          </div>
          <div>
            <span>Retreat</span>
            <strong>{card.retreatCost.length > 0 ? <Pips types={card.retreatCost} /> : "Free"}</strong>
          </div>
        </section>
      )}

      <dl className="meta">
        <div>
          <dt>Illustrator</dt>
          <dd>{card.artist ?? "Unknown"}</dd>
        </div>
        <div>
          <dt>Released</dt>
          <dd>{release ?? "Unknown"}</dd>
        </div>
      </dl>

      <p className="links">
        {card.tcgplayer?.url && (
          <a href={card.tcgplayer.url} target="_blank" rel="noreferrer">
            TCGplayer
          </a>
        )}
        {card.cardmarket?.url && (
          <a href={card.cardmarket.url} target="_blank" rel="noreferrer">
            Cardmarket
          </a>
        )}
      </p>
    </article>
  );
}

function Vital({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function VariantRow({ name, point, lead }: { name: string; point?: PricePoint; lead: boolean }) {
  if (!point) return null;
  return (
    <div className={lead ? "variant lead" : "variant"}>
      <span>{name}</span>
      <span>Market {priceText(point.market)}</span>
      <span>Low {priceText(point.low)}</span>
      <span>Mid {priceText(point.mid)}</span>
      <span>High {priceText(point.high)}</span>
    </div>
  );
}
