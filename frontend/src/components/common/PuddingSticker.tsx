export function PuddingSticker() {
  return (
    <span className="pudding-sticker grid aspect-square w-full [&>img]:col-start-1 [&>img]:row-start-1 [&>img]:w-full">
      <img src="/pudding-cherry.svg" alt="" draggable={false} />
      <img src="/pudding-eyes.svg" alt="" draggable={false} />
      <img src="/pudding-mail.svg" alt="" draggable={false} />
    </span>
  );
}
