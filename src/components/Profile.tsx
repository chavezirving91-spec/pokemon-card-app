import { getSet } from "../catalog";
import { formatCardNumber, headlinePrice, isPokemon, isRadiant, orderedVariants, variantLabel } from "../cards";
import { gradedSearchLinks } from "../graded";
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
  const variants = orderedVariants(card);
  const release = formatApiDate(card.set.releaseDate);
  const tcgUpdated = formatApiDate(card.tcgplayer?.updatedAt);
  const cmUpdated = formatApiDate(card.cardmarket?.updatedAt);
  const symbol = getSet(card.set.id)?.symbol;
  const graded = gradedSearchLinks(card);
  const cardmarketBits = [
    card.cardmarket?.trend != null ? `Trend ${money(card.cardmarket.trend, "EUR")}` : null,
    card.cardmarket?.avg30 != null ? `30-day avg ${money(card.cardmarket.avg30, "EUR")}` : null,
  ].filter(Boolean);
  const reverseBits = [
    card.cardmarket?.reverseTrend != null ? `Reverse trend ${money(card.cardmarket.reverseTrend, "EUR")}` : null,
    card.cardmarket?.reverseAvg30 != null ? `Reverse 30-day avg ${money(card.cardmarket.reverseAvg30, "EUR")}` : null,
  ].filter(Boolean);

  return (
    <article className="profile">
      <section className="prompt" aria-label="Raw price" data-testid="raw-prices">
        <p className="kicker">Raw (ungraded)</p>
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
            : "TCGplayer hasn't posted a raw price for the usual printing."}
        </p>
        {signal && (signal.tier || signal.sleeper) && (
          <p className="fine" data-testid="peak-price">
            Highest printing · {peakPhrase(signal)}
          </p>
        )}
        {variants.length > 0 && card.tcgplayer && (
          <div className="raw-table">
            {variants.map((key) => (
              <RawRow key={key} name={variantLabel(key)} point={card.tcgplayer?.prices[key]} lead={key === headline?.variant} />
            ))}
          </div>
        )}
        <p className="fine" data-testid="updated">
          {tcgUpdated ? `TCGplayer updated ${tcgUpdated}` : "No TCGplayer update date."}
        </p>
        {cardmarketBits.length > 0 && (
          <p className="market-line" data-testid="cardmarket">
            Cardmarket {cardmarketBits.join(" · ")}
          </p>
        )}
        {reverseBits.length > 0 && <p className="fine">{reverseBits.join(" · ")}</p>}
        {cmUpdated && <p className="fine">Cardmarket updated {cmUpdated}</p>}
      </section>

      <section className="block" data-testid="graded-prices">
        <h3>Graded prices</h3>
        <p className="fine">
          Binder does not load slab prices. These open a price guide and sold listings for this card.
        </p>
        <p className="links graded-links">
          <a href={graded.priceCharting} target="_blank" rel="noreferrer">
            PriceCharting search
          </a>
          <a href={graded.ebayPsa10} target="_blank" rel="noreferrer">
            eBay sold · PSA 10
          </a>
          <a href={graded.ebayPsa9} target="_blank" rel="noreferrer">
            eBay sold · PSA 9
          </a>
        </p>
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

function RawRow({ name, point, lead }: { name: string; point?: PricePoint; lead: boolean }) {
  if (!point) return null;
  return (
    <div className={lead ? "raw-row lead" : "raw-row"}>
      <span>{name}</span>
      <span>
        Market {priceText(point.market)} · Low {priceText(point.low)} · Mid {priceText(point.mid)}
      </span>
    </div>
  );
}
