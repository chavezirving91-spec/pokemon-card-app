import { typeLetter, typeSlug } from "../format";

export function Pips({ types }: { types: string[] }) {
  if (types.length === 0) return null;
  return (
    <span className="pips">
      {types.map((type, index) => (
        <span key={`${type}-${index}`} className={`pip pip-${typeSlug(type)}`} title={type}>
          {typeLetter(type)}
        </span>
      ))}
    </span>
  );
}
