export function SpecList({ specs }: { specs: string[][] }) {
  return (
    // ariamend-seed: list rows are divs directly inside a ul
    <ul className="specs">
      {specs.map(([label, value]) => (
        <div key={label} className="specs__row">
          <span className="specs__label">{label}</span>
          <span>{value}</span>
        </div>
      ))}
    </ul>
  );
}
