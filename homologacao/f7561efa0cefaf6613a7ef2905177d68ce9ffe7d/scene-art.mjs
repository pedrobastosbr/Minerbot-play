import {loadArt} from './slate.mjs?v=2';

// Reuse the departure request at arrival. Late results from a superseded
// destination must never unlock input or redraw the current scene.
export function sceneGate(prepare, start, finish) {
  let active, warming;
  function activate(destination) {
    const key = destination.mine + '/' + destination.floor;
    if (active?.key === key) return;
    const ticket = {key};
    active = ticket;
    start();
    const request = warming?.destination === destination ? warming.request : prepare(destination);
    warming = null;
    request.then(ok => {
      if (active !== ticket) return;
      if (!ok) active = undefined;
      finish(ok);
    });
  }
  activate.preload = destination => {
    warming = {destination, request:prepare(destination)};
  };
  return activate;
}

export function sceneLoader({terrain, sprites, robot, loading, setReady, getState}) {
  async function prepare(destination) {
    const ground = terrain(destination);
    // A missing optional sprite can use its existing drawing fallback.
    const [floorOK, robotOK] = await Promise.all([
      ground, loadArt(robot), ...sprites(destination).map(loadArt),
    ]);
    return floorOK && robotOK;
  }
  const activate = sceneGate(prepare, () => setReady(false), ok => {
    if (ok) {
      loading.hidden = true;
      loading.style.display = 'none';
      setReady(true);
      return;
    }
    loading.hidden = false;
    loading.style.display = 'grid';
    const retry = document.createElement('button');
    retry.textContent = 'Recarregar imagens';
    retry.style.width = 'auto';
    retry.onclick = () => {
      loading.textContent = 'Carregando cenário…';
      activate(getState());
    };
    loading.replaceChildren(retry);
  });
  return activate;
}
