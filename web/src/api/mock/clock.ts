// Mock only. The clock of the server. It reads the computer's clock once and then counts by itself,
// so changing the computer's clock does not change a price. All tabs follow the first one.
const channelName = 'ecovalyze.demo.clock';

let offset = Date.now() - performance.now();

/** Milliseconds, as from `Date.now()`. */
export function getServerTime(): number {
  return Math.floor(performance.now() + offset);
}

/** Done when an open tab gave its time, or when there is no other tab. */
export const clockReady = new Promise<void>((resolve) => {
  if (typeof BroadcastChannel === 'undefined') return resolve();
  const channel = new BroadcastChannel(channelName);
  let isReady = false;
  const finish = () => {
    isReady = true;
    resolve();
  };
  channel.onmessage = ({ data }: MessageEvent<'ask' | number>) => {
    if (data === 'ask') {
      if (isReady) channel.postMessage(performance.now() + offset);
    } else if (!isReady) {
      offset = data - performance.now();
      finish();
    }
  };
  channel.postMessage('ask');
  setTimeout(finish, 150);
});
