let pending = 0;

function update() {
  document.body?.classList.toggle('loading', pending > 0);
}

export function startLoading() {
  pending++;
  update();
}

export function stopLoading() {
  pending = Math.max(0, pending - 1);
  update();
}

export async function withLoading(task) {
  startLoading();
  try {
    return await task();
  } finally {
    stopLoading();
  }
}
