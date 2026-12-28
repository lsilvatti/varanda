const leafTurns = [0, 90, 180, 270];

export function Brand() {
  return (
    <div className="varanda-brand flex flex-none items-center gap-3">
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="varanda-brand-icon size-10 flex-none"
      >
        <rect width="100" height="100" rx="20" className="fill-primary" />
        {leafTurns.map((turn) => (
          <path
            key={turn}
            d="M8 8C32 8 46 22 46 46C22 46 8 32 8 8Z"
            transform={`rotate(${turn} 50 50)`}
            className="fill-background"
          />
        ))}
      </svg>
      <h1 className="varanda-brand-name font-bold text-3xl leading-none">Varanda</h1>
    </div>
  );
}
