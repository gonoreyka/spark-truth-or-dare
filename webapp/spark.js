(() => {
  "use strict";
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const user = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  const userId = user ? user.id : 0;
  const userName = user ? (user.first_name || "Player") : "Player";
  let currentCat = "classic";
  let currentCatTitle = "Классика";
  let currentTaskId = null;
  let timerInterval = null;
  let wheelDeg = 0;

  const $ = (id) => document.getElementById(id);
  function haptic(style) {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(style || "light");
  }
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 2200);
  }
  async function loadProfile() {
    if (!userId) return;
    try {
      const response = await fetch(`/api/profile?user_id=${userId}&name=${encodeURIComponent(userName)}`);
      if (!response.ok) throw new Error("profile");
      const data = await response.json();
      if (data && typeof data.score !== "undefined") $("coinsVal").textContent = data.score;
    } catch (_) { /* Keep the local preview usable when the API is offline. */ }
  }
  loadProfile();

  document.querySelectorAll(".deck-chip").forEach((button) => {
    button.addEventListener("click", () => {
      haptic("light");
      document.querySelectorAll(".deck-chip").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      currentCat = button.dataset.cat;
      currentCatTitle = button.dataset.title;
      $("choiceDeckPill").textContent = currentCatTitle;
    });
  });

  window.switchTab = function(name, button) {
    haptic("light");
    document.querySelectorAll(".tab-btn").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    ["game", "roulette", "shop"].forEach((tab) => {
      const panel = $(`tab-${tab}`);
      panel.classList.toggle("hidden", tab !== name);
    });
  };

  window.drawTask = async function(kind) {
    haptic("medium");
    $("choiceView").classList.add("hidden");
    $("taskView").classList.remove("hidden");
    const pill = $("taskPill");
    pill.textContent = kind === "truth" ? "Правда" : "Действие";
    pill.className = `pill ${kind}`;
    $("timerFill").style.background = kind === "truth" ? "var(--cyan-strong)" : "var(--coral)";
    $("taskText").textContent = "Подбираем задание…";
    try {
      const response = await fetch(`/api/task?cat=${encodeURIComponent(currentCat)}&kind=${encodeURIComponent(kind)}&user_id=${userId}`);
      if (!response.ok) throw new Error("task");
      const data = await response.json();
      currentTaskId = data.id || null;
      $("taskText").textContent = data.text || "Задание не найдено";
      startTimer(60);
    } catch (_) {
      $("taskText").textContent = "Не удалось загрузить задание. Попробуй ещё раз.";
      startTimer(60);
    }
  };

  window.finishTask = async function(completed) {
    haptic(completed ? "medium" : "light");
    clearInterval(timerInterval);
    if (userId) {
      try {
        const response = await fetch("/api/complete", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({user_id:userId,name:userName,task_id:currentTaskId,ok:completed})
        });
        if (response.ok) {
          const data = await response.json();
          if (typeof data.score !== "undefined") $("coinsVal").textContent = data.score;
        }
      } catch (_) { /* The bot remains the source of truth for rewards. */ }
    }
    showToast(completed ? "+10 ⚡ Выполнено" : "Задание пропущено");
    $("taskView").classList.add("hidden");
    $("choiceView").classList.remove("hidden");
    currentTaskId = null;
  };

  function startTimer(seconds) {
    clearInterval(timerInterval);
    let left = seconds;
    const render = () => {
      $("timerDisplay").textContent = `${String(Math.floor(left/60)).padStart(2,"0")}:${String(left%60).padStart(2,"0")}`;
      $("timerFill").style.width = `${(left / seconds) * 100}%`;
      if (left <= 10) $("timerFill").style.background = "var(--coral)";
    };
    render();
    timerInterval = window.setInterval(() => {
      if (left > 0) { left--; render(); }
      else clearInterval(timerInterval);
    }, 1000);
  }

  window.spinRoulette = function() {
    haptic("heavy");
    wheelDeg += 1080 + Math.floor(Math.random() * 360);
    $("wheelEl").style.transform = `rotate(${wheelDeg}deg)`;
    window.setTimeout(() => showToast("Твой следующий ход уже рядом"), 2100);
  };

  window.buyShop = async function(itemKey, cost, label) {
    haptic("medium");
    if (!userId) return showToast("Открой Spark в Telegram");
    try {
      const response = await fetch("/api/shop", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({user_id:userId,name:userName,item_key:itemKey,cost})
      });
      const data = await response.json();
      if (data.ok) {
        $("coinsVal").textContent = data.score;
        showToast(`Добавлено: ${label}`);
      } else showToast(data.error || "Не хватает искр");
    } catch (_) { showToast("Проверь подключение"); }
  };

  (function initSwipe() {
    const card = $("taskCard");
    if (!card) return;
    let startX = 0, dx = 0;
    card.addEventListener("touchstart", (event) => {
      startX = event.touches[0].clientX;
      dx = 0;
      card.style.transition = "none";
    }, {passive:true});
    card.addEventListener("touchmove", (event) => {
      dx = event.touches[0].clientX - startX;
      if (Math.abs(dx) > 10) card.style.transform = `translateX(${dx * .35}px) rotate(${dx * .018}deg)`;
    }, {passive:true});
    card.addEventListener("touchend", () => {
      card.style.transition = "";
      card.style.transform = "";
      if (dx > 85) window.finishTask(true);
      else if (dx < -85) window.finishTask(false);
      dx = 0;
    });
  })();

  // A real, procedural 3D mascot: soft organic glass/jelly creature, not a robot.
  function initSpark3D() {
    const host = $("mascotStage");
    const canvas = $("spark3d");
    if (!host || !canvas || !window.THREE) {
      if (host) host.classList.add("mascot-fallback");
      return;
    }
    const THREE = window.THREE;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
    } catch (_) {
      host.classList.add("mascot-fallback");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    camera.position.set(0, 0, 5.3);

    scene.add(new THREE.AmbientLight(0xffffff, .82));
    const key = new THREE.DirectionalLight(0xc9ffff, 2.0);
    key.position.set(-3, 4, 5); scene.add(key);
    const rim = new THREE.PointLight(0xff9b91, 2.4, 10);
    rim.position.set(2, 1, -2); scene.add(rim);
    const fill = new THREE.PointLight(0x66dbe8, 1.7, 8);
    fill.position.set(-2, -1, 3); scene.add(fill);

    const creature = new THREE.Group();
    scene.add(creature);

    const geometry = new THREE.SphereGeometry(1, 96, 72);
    const position = geometry.attributes.position;
    const original = position.array.slice();
    for (let i = 0; i < position.count; i++) {
      const x = original[i*3], y = original[i*3+1], z = original[i*3+2];
      const phi = Math.atan2(z, x);
      const ring = Math.sqrt(x*x + z*z);
      const wave = Math.sin(phi*3 + y*2.4) * .055 * Math.pow(ring, 1.4);
      const soft = Math.cos(phi*2 - y*3.2) * .025 * ring;
      position.setXYZ(i, x*(.94 + wave + soft), y*1.02 + .055*Math.sin(phi*2.0)*ring*ring, z*(.84 + wave + soft));
    }
    geometry.computeVertexNormals();
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color:0x9cecf0, metalness:0.02, roughness:.24, transmission:.12,
      thickness:.8, clearcoat:1, clearcoatRoughness:.13,
      emissive:0x174b55, emissiveIntensity:.42
    });
    const body = new THREE.Mesh(geometry, bodyMaterial);
    body.scale.set(1,1.04,1);
    creature.add(body);

    const eyeMaterial = new THREE.MeshPhysicalMaterial({color:0x14323a,roughness:.17,metalness:.02,clearcoat:1});
    const shineMaterial = new THREE.MeshBasicMaterial({color:0xffffff});
    function addEye(x,y,z,scale) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(scale,24,20),eyeMaterial);
      eye.position.set(x,y,z); eye.scale.set(.82,1.15,.42); creature.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(scale*.24,16,12),shineMaterial);
      shine.position.set(x-scale*.16,y+scale*.24,z+scale*.39); creature.add(shine);
    }
    addEye(-.29,.12,.78,.092); addEye(.29,.12,.78,.092);

    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.16,-.12,.79),
      new THREE.Vector3(-.08,-.19,.83),
      new THREE.Vector3(0,-.205,.84),
      new THREE.Vector3(.09,-.19,.83),
      new THREE.Vector3(.16,-.12,.79)
    ]);
    const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve,24,.018,8,false),
      new THREE.MeshBasicMaterial({color:0x24515a}));
    creature.add(smile);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.28,.012,8,110),
      new THREE.MeshBasicMaterial({color:0x82e8ec,transparent:true,opacity:.32})
    );
    halo.rotation.set(.95,.1,.3); creature.add(halo);
    const halo2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.42,.008,8,110),
      new THREE.MeshBasicMaterial({color:0xffa39b,transparent:true,opacity:.22})
    );
    halo2.rotation.set(1.35,.65,-.3); creature.add(halo2);

    const particleGroup = new THREE.Group(); scene.add(particleGroup);
    const particleMaterial = new THREE.MeshBasicMaterial({color:0xbaf7f4,transparent:true,opacity:.8});
    [[-1.45,.62,.1,.035],[1.35,.42,.2,.045],[-1.15,-.65,.2,.025],[1.3,-.72,-.1,.03],[.0,1.42,-.2,.025]].forEach(([x,y,z,r])=>{
      const p = new THREE.Mesh(new THREE.SphereGeometry(r,12,10),particleMaterial);
      p.position.set(x,y,z); particleGroup.add(p);
    });

    function resize() {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w,h,false);
      camera.aspect = w/h; camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host); resize();

    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (!reduced) {
        creature.position.y = Math.sin(t*1.15)*.055;
        creature.rotation.y = Math.sin(t*.46)*.18;
        creature.rotation.x = Math.sin(t*.72)*.035;
        halo.rotation.z = t*.12;
        halo2.rotation.z = -t*.08;
        particleGroup.rotation.y = t*.08;
      }
      renderer.render(scene,camera);
    }
    animate();
    canvas.addEventListener("pointerdown", () => { haptic("light"); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",initSpark3D);
  else initSpark3D();
})();