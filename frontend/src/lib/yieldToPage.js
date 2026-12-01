// Lets the page breathe during a long render (progress, clicks) without the browser's timer
// throttling. setTimeout in a hidden tab runs at most once a second, and after a few minutes
// once a minute, so a render that yielded with setTimeout crawled whenever the producer switched
// tabs while waiting. A message on a MessageChannel is not throttled that way.

export function yieldToPage() {
  if (typeof MessageChannel === "undefined") return new Promise((resolve) => setTimeout(resolve, 0));
  return new Promise((resolve) => {
    // A channel per call, closed once used, so nothing stays open after the render (Node tests).
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });
}

/** Resolves when the encoder has taken a frame off its queue (or soon, if it can't say). */
export function encoderDequeued(encoder, fallbackMs = 250) {
  return new Promise((resolve) => {
    let timer = null;
    const done = () => {
      clearTimeout(timer);
      encoder.removeEventListener?.("dequeue", done);
      resolve();
    };
    if ("ondequeue" in encoder) {
      encoder.addEventListener("dequeue", done);
      // Never hang if the encoder errors or closes without a dequeue event.
      timer = setTimeout(done, fallbackMs);
    } else {
      yieldToPage().then(done);
    }
  });
}
