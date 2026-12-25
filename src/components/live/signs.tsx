/** Solid signs, for where the apps have the filled kind; everything drawn in line comes from lucide. */
const solid = (d: string, cut?: string) =>
  function Sign({ size = 20 }: { size?: number }) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
        <path d={d} fill="currentColor" />
        {cut && (
          <path
            d={cut}
            fill="none"
            stroke="var(--cut, #fff)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    );
  };

const DISC = "M12 1.8a10.2 10.2 0 1 1 0 20.4 10.2 10.2 0 0 1 0-20.4Z";

export const CheckDisc = solid(DISC, "m7.6 12.4 3.1 3.2 5.8-7.1");
export const WarnFill = solid(
  "M10.2 3.4a2.1 2.1 0 0 1 3.6 0l8.6 15a2.1 2.1 0 0 1-1.8 3.1H3.4a2.1 2.1 0 0 1-1.8-3.1Z",
  "M12 9v4.6M12 17.4v.1",
);
export const CheckSeal = solid(
  "m12 1.4 2.7 2 3.3-.3 1.3 3.1 3 1.6-.4 3.3 1.7 2.9-2.2 2.5-.1 3.4-3.2.9-1.8 2.8-3.2-1-3.2 1L8 20.8l-3.2-.9-.1-3.4L2.5 14l1.7-2.9-.4-3.3 3-1.6L8 3.1l3.3.3Z",
  "m8 12.2 2.9 3 5.2-6.4",
);
export const StarFill = solid(
  "m12 1.9 3 6.6 7.1.8-5.3 4.9 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1-5.3-4.9 7.1-.8Z",
);
export const PersonFill = solid(
  "M12 2.2a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8Zm0 11.6c5 0 8.8 2.7 8.8 6.1 0 1.2-.8 1.9-2 1.9H5.2c-1.2 0-2-.7-2-1.9 0-3.4 3.8-6.1 8.8-6.1Z",
);
export const BellFill = solid(
  "M12 1.8c-.9 0-1.6.7-1.6 1.6v.4a6.6 6.6 0 0 0-5 6.4v3.7l-1.9 3c-.6 1 .1 2 1.1 2h14.8c1 0 1.7-1 1.1-2l-1.9-3v-3.7a6.6 6.6 0 0 0-5-6.4v-.4c0-.9-.7-1.6-1.6-1.6Zm-2.7 18.3h5.4a2.7 2.7 0 0 1-5.4 0Z",
);
export const HouseFill = solid(
  "M11 2.3a1.5 1.5 0 0 1 2 0l9 7.9c.7.6.3 1.7-.6 1.7h-1.1v8.2c0 .9-.7 1.6-1.6 1.6h-4.2v-6.4c0-.6-.4-1-1-1h-3c-.6 0-1 .4-1 1v6.4H5.3c-.9 0-1.6-.7-1.6-1.6v-8.2H2.6c-.9 0-1.3-1.1-.6-1.7Z",
);
export const CarFill = solid(
  "M7.3 4.2h9.4c1.2 0 2.2.7 2.7 1.8l1.3 3.2c1.3.6 2.1 1.7 2.1 3.2v6.8c0 .9-.6 1.5-1.5 1.5h-.8c-.9 0-1.5-.6-1.5-1.5v-1.1H5v1.1c0 .9-.6 1.5-1.5 1.5h-.8c-.9 0-1.5-.6-1.5-1.5v-6.8c0-1.5.8-2.6 2.1-3.2L4.6 6c.5-1.1 1.5-1.8 2.7-1.8Zm-.1 2-1.1 2.7h11.8l-1.1-2.7ZM5.2 12a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm13.6 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm-9.6.8a.9.9 0 0 0 0 1.8h5.6a.9.9 0 0 0 0-1.8Z",
);
export const Pin = solid(
  "M12 1.8a4 4 0 0 1 1.1 7.850V15.5a1.1 1.1 0 0 1-2.2 0V9.650A4 4 0 0 1 12 1.8ZM8.5 13.9v1.7c-2.6.4-4.3 1.2-4.3 2 0 1.2 3.5 2.2 7.8 2.2s7.8-1 7.8-2.2c0-.8-1.7-1.6-4.3-2v-1.7c3.7.5 6.3 1.9 6.3 3.7 0 2.3-4.3 4-9.8 4s-9.8-1.7-9.8-4c0-1.8 2.6-3.2 6.3-3.7Z",
);
