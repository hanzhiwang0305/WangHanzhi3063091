/* 王翰芝 · 3D 个人简历 — procedural low-poly spiral town
 * Built with Three.js r159 (UMD). No external models or textures:
 * every building, tree, cloud and the car is generated in code.
 */
(function () {
  'use strict';

  var T = window.THREE;

  var R = 12.4;            // spiral radius
  var TURNS = 6.0;         // one full loop per floor
  var Y0 = 0.35;           // road height at the entrance
  var Y1 = 47.0;           // road height at the top (7.8 per floor, open sightline)
  var ROAD_W = 8.2;        // two lanes, widened outward
  var ROAD_OFFSET = 2.1;   // road centre is 2.1 outward of the up-lane path
  var LANE = 3.9;          // outer lane offset; keeps the car clear of the guard rail
  var STOP_T = [0.012, 0.1667, 0.3333, 0.5, 0.6667, 0.8333, 1.0];

  var COL = {
    cream: 0xefe5d3,
    creamDeep: 0xe3d6c1,
    paper: 0xfaf5e9,
    asphalt: 0x2b2c34,
    asphaltNight: 0x14161e,
    white: 0xfdf9ef,
    red: 0xb52f45,
    redDeep: 0x7d1f2f,
    teal: 0x2f6f63,
    tealDeep: 0x214f47,
    green: 0x739b78,
    greenDeep: 0x3d6552,
    pink: 0xeec3ca,
    pinkDeep: 0xd7a0aa,
    plum: 0x6b5a70,
    gold: 0xd4a24b,
    navy: 0x233b4d,
    skyDay: 0xe6eef2,
    fogDay: 0xdfeaf0,
    fogNight: 0x0a1322,
    night: 0x0a1120,
    neonCyan: 0x58e6df,
    neonPink: 0xff5f9e
  };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function damp(current, target, lambda, dt) { return lerp(current, target, 1 - Math.exp(-lambda * dt)); }

  function texture(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    draw(ctx, w, h);
    var tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function glowTexture() {
    return texture(128, 128, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.22, 'rgba(255,255,255,.72)');
      g.addColorStop(0.55, 'rgba(255,255,255,.18)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function signTexture(name, no, signColor, inkColor) {
    var tex = texture(2048, 384, function (ctx, w, h) {
      ctx.fillStyle = signColor;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 4;
      ctx.strokeRect(26, 26, w - 52, h - 52);
      ctx.globalAlpha = 1;

      ctx.fillStyle = inkColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '500 46px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText(no, 84, h / 2 + 4);

      ctx.textAlign = 'center';
      ctx.font = '800 150px "Arial Black", Arial, sans-serif';
      try { ctx.letterSpacing = '8px'; } catch (e) { /* older canvas */ }
      ctx.fillText(name, w / 2 + 24, h / 2 + 8);

      ctx.textAlign = 'right';
      ctx.font = '500 36px "IBM Plex Mono", Consolas, monospace';
      ctx.globalAlpha = 0.65;
      ctx.fillText('3D CV', w - 84, h / 2 + 4);
      ctx.globalAlpha = 1;

      ctx.fillStyle = inkColor;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(84, 74, 2, h - 148);
      ctx.globalAlpha = 1;
    });
    // NPOT-safe: without this, WebGL1 silently samples this canvas as black.
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    return tex;
  }

  function plaqueTexture() {
    return texture(1024, 512, function (ctx, w, h) {
      ctx.fillStyle = '#f7f0e2';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2b3038';
      ctx.lineWidth = 5;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = '#b52f45';
      ctx.fillRect(54, 64, 54, 5);
      ctx.fillStyle = '#2b3038';
      ctx.textAlign = 'left';
      ctx.font = '600 30px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText('3D CURRICULUM VITAE', 54, 132);
      ctx.font = '500 94px Georgia, serif';
      ctx.fillText('WANG', 50, 244);
      ctx.fillText('HANZHI', 50, 336);
      ctx.fillStyle = '#b52f45';
      ctx.font = '600 58px "Microsoft YaHei", serif';
      ctx.fillText('王翰芝', 54, 424);
      ctx.fillStyle = '#5b6672';
      ctx.font = '500 24px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText('EST. 2026 · HONG KONG', 58, 464);
    });
  }

  function stripeTexture(a, b) {
    return texture(512, 128, function (ctx, w, h) {
      var n = 9;
      for (var i = 0; i < n; i++) {
        ctx.fillStyle = i % 2 ? a : b;
        ctx.fillRect(i * w / n, 0, w / n + 1, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,.08)';
      ctx.fillRect(0, h - 10, w, 10);
    });
  }

  function createWorld(canvas, options) {
    options = options || {};
    var mobile = window.innerWidth <= 760;
    var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var renderer, scene, camera, clock;
    var car, carT = STOP_T[0], travel = null, entryDrive = null, uTurn = null, pivot = null, exitDrive = null;
    var carLane = 0, carDir = 1;
    var ENTRY_Z0 = 22.4, ENTRY_Z1 = 12.4;
    var stopIndex = 0;
    var mode = 'overview';
    // Arrival is a cut, not a chase: the next updateCamera() after a travel /
    // entry hands the focus pose straight to the camera instead of damping.
    var camSnap = false;
    var camPos = new T.Vector3(33.6, 19, 66);
    var camLook = new T.Vector3(-3, 17.6, 0);
    var lookAtNow = new T.Vector3(-3, 17.6, 0);
    var orbit = { yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0, moved: 0 };
    var introOrbit = 1.10;
    var hovered = -1;
    var hoverRing, hoverRingTarget = new T.Vector3();
    var themeTarget = 0, themeMix = 0;
    var isNight = false;
    var time = 0;
    var raycaster = new T.Raycaster();
    var pointer = new T.Vector2(-10, -10);
    var hitMeshes = [];
    var shopGroups = [];
    var markers = [];
    var clouds = [];
    var balloons = [];
    var islandBits = [];
    var sunSprite, moonSprite, stars, sunLight, hemi, fillLight, carLight, carFill;
    var skyUniforms;
    var glowTex = glowTexture();
    var themed = [];
    var neonMats = [];
    var signGlows = [];
    var lampGlow, neonGlow;
    var carWheels = [];
    var carSpeed = 0;
    var lastPointerDown = 0;
    var onHover = null, onSelect = null, onArrive = null, onDrive = null;
    var disposed = false;
    var roadCurvePoints = [];
    var roadMeshes = [];

    // ------------------------------------------------------------------
    // Entrance bridge / welcome gate (used by the opening drive-in)
    // ------------------------------------------------------------------
    function buildEntry() {
      var g = new T.Group();
      scene.add(g);

      var cream = std(0xefe5d3, { roughness: 0.92 });
      register(cream, 0xefe5d3, 0x2f3a49);
      var asphalt = std(0x2d2e35, { roughness: 0.96 });
      register(asphalt, 0x2d2e35, 0x11151d);
      var rust = std(0xb5523b, { roughness: 0.82 });
      var line = new T.MeshBasicMaterial({ color: 0xf7f0e2 });

      // raised approach road, from the cloud edge into the tower lobby
      addBox(g, 5.8, 0.2, 17.6, asphalt, 0, 0.25, 16.8);
      addBox(g, 6.1, 0.34, 17.6, cream, 0, 0.02, 16.8);
      // keep the outer curb on the left only: the right side opens into the
      // 00 right-turn apron, so the car never crosses a raised edge.
      addBox(g, 0.2, 0.42, 17.6, cream, -2.95, 0.36, 16.8);
      for (var z = 9.5; z < 25.2; z += 2.2) {
        addBox(g, 0.08, 0.012, 1.1, line, 0, 0.37, z);
      }
      // bridge supports down into the cloud sea
      [-2.35, 2.35].forEach(function (x) {
        addBox(g, 0.28, 7.6, 0.28, cream, x, -3.5, 24.4);
      });

      // entry rails: only the left side remains; the right side is the
      // open right-turn passage into the 00 profile.
      var railMat = std(0x5a4a3d);
      for (var zz = 10; zz <= 25; zz += 2.5) {
        addBox(g, 0.07, 0.95, 0.07, railMat, -2.95, 0.82, zz);
      }
      addBox(g, 0.06, 0.06, 15.4, railMat, -2.95, 1.38, 17.5);

      // welcome arch, just before the plaza
      var gateZ = 18.4;
      [-4.1, 4.1].forEach(function (x) {
        // tall and wide enough for the roof rack and spare wheel to pass cleanly
        addBox(g, 0.9, 4.0, 0.9, cream, x, 2.35, gateZ);
        addBox(g, 1.05, 0.32, 1.05, rust, x, 0.42, gateZ);
        var lamp = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshStandardMaterial({ color: 0xffe0ad, emissive: 0xffb45e, emissiveIntensity: 1.2 }));
        lamp.position.set(x, 3.55, gateZ + 0.48);
        g.add(lamp);
      });
      addBox(g, 9.3, 0.55, 0.9, cream, 0, 4.15, gateZ);
      addBox(g, 9.3, 0.08, 0.98, rust, 0, 3.87, gateZ);
      var gateTex = texture(1024, 220, function (ctx, w, h) {
        ctx.fillStyle = '#f3e7cf'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#2b3038'; ctx.globalAlpha = 0.28; ctx.lineWidth = 4; ctx.strokeRect(12, 12, w - 24, h - 24); ctx.globalAlpha = 1;
        ctx.fillStyle = '#2b3038'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '600 74px Georgia, serif'; ctx.fillText('WELCOME', w / 2, 82);
        ctx.fillStyle = '#b52f45'; ctx.font = '500 30px "Microsoft YaHei", sans-serif'; ctx.fillText('王翰芝 · 3D CURRICULUM VITAE', w / 2, 154);
      });
      gateTex.generateMipmaps = false;
      gateTex.minFilter = T.LinearFilter;
      var gateSign = new T.Mesh(new T.PlaneGeometry(5.4, 0.82), new T.MeshBasicMaterial({ map: gateTex, toneMapped: false }));
      gateSign.position.set(0, 4.15, gateZ + 0.47);
      g.add(gateSign);

      // crimson threshold line
      addBox(g, 5.2, 0.018, 0.1, rust, 0, 0.44, gateZ - 0.5);

      // asphalt apron: the car turns right from the bridge into the 00 stop
      var apPos = [], apIdx = [];
      var AN = 54;
      for (var ai = 0; ai <= AN; ai++) {
        var au = ai / AN;
        var ap = entryCurvePoint(au);
        var at = entryCurveTangent(au);
        var side = new T.Vector3(-at.z, 0, at.x).normalize();
        apPos.push(
          ap.x - side.x * 2.35, ap.y + 0.015, ap.z - side.z * 2.35,
          ap.x + side.x * 2.35, ap.y + 0.015, ap.z + side.z * 2.35
        );
      }
      for (var aj = 0; aj < AN; aj++) {
        var aa = aj * 2;
        apIdx.push(aa, aa + 1, aa + 2, aa + 2, aa + 1, aa + 3);
      }
      var apGeo = new T.BufferGeometry();
      apGeo.setAttribute('position', new T.Float32BufferAttribute(apPos, 3));
      apGeo.setIndex(apIdx);
      apGeo.computeVertexNormals();
      var apron = new T.Mesh(apGeo, asphalt);
      apron.receiveShadow = true;
      scene.add(apron);
    }

    // ------------------------------------------------------------------
    // Path
    // ------------------------------------------------------------------
    function angleAt(t) { return Math.PI / 2 - t * TURNS * Math.PI * 2; }
    function pathPoint(t, out) {
      var a = angleAt(t);
      out = out || new T.Vector3();
      return out.set(Math.cos(a) * R, Y0 + (Y1 - Y0) * t, Math.sin(a) * R);
    }
    function tangentAt(t, out) {
      var a = angleAt(t);
      var da = -TURNS * Math.PI * 2;
      out = out || new T.Vector3();
      out.set(-Math.sin(a) * R * da, (Y1 - Y0), Math.cos(a) * R * da);
      return out.normalize();
    }
    function outwardAt(t, out) {
      var a = angleAt(t);
      out = out || new T.Vector3();
      return out.set(Math.cos(a), 0, Math.sin(a));
    }
    function roadPoint(t) {
      var p = pathPoint(t);
      var o = outwardAt(t);
      p.x += o.x * ROAD_OFFSET;
      p.z += o.z * ROAD_OFFSET;
      return p;
    }
    function lanePoint(t, lane) {
      var p = pathPoint(t);
      var o = outwardAt(t);
      p.x += o.x * lane;
      p.z += o.z * lane;
      return p;
    }
    function towerRadius(y) { return 7.45 - (y / 37) * 0.75; }

    // ------------------------------------------------------------------
    // Materials
    // ------------------------------------------------------------------
    function std(color, opts) {
      return new T.MeshStandardMaterial(Object.assign({
        color: color,
        roughness: 0.88,
        metalness: 0.0,
        flatShading: false
      }, opts || {}));
    }
    function flat(color, opts) {
      return std(color, Object.assign({ flatShading: true }, opts || {}));
    }
    function register(m, day, night, opts) {
      opts = opts || {};
      var rec = {
        m: m,
        day: new T.Color(day),
        night: new T.Color(night),
        eDay: opts.eDay != null ? new T.Color(opts.eDay) : null,
        eNight: opts.eNight != null ? new T.Color(opts.eNight) : null,
        iDay: opts.iDay != null ? opts.iDay : 0,
        iNight: opts.iNight != null ? opts.iNight : 0,
        oDay: opts.oDay,
        oNight: opts.oNight
      };
      themed.push(rec);
      m.color.copy(rec.day);
      if (rec.eDay) { m.emissive.copy(rec.eDay); m.emissiveIntensity = rec.iDay; }
      if (rec.oDay != null) { m.opacity = rec.oDay; m.transparent = true; }
      return m;
    }

    // ------------------------------------------------------------------
    // Init
    // ------------------------------------------------------------------
    function init() {
      renderer = new T.WebGLRenderer({
        canvas: canvas,
        antialias: !mobile,
        alpha: false,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;

      scene = new T.Scene();
      scene.fog = new T.FogExp2(COL.fogDay, 0.0026);
      camera = new T.PerspectiveCamera(mobile ? 48 : 38, window.innerWidth / window.innerHeight, 0.1, 400);
      camera.position.copy(camPos);

      clock = new T.Clock();

      buildSky();
      buildLights();
      buildGround();
      buildEntry();
      buildRoad();
      buildTower();
      buildFloorContactShadows();
      buildShops();
      buildParkingDeck();
      buildCar();
      buildEnvironment();
      buildMarkers();

      applyTheme(0);
      resize();
      window.addEventListener('resize', resize);
      bindPointer();
      mode = 'overview';
      renderer.setAnimationLoop(animate);
    }

    // ------------------------------------------------------------------
    // Sky
    // ------------------------------------------------------------------
    function buildSky() {
      skyUniforms = {
        topColor: { value: new T.Color(0xb3d3e2) },
        bottomColor: { value: new T.Color(0xedf2f0) },
        offset: { value: 22 },
        exponent: { value: 0.82 }
      };
      var sky = new T.Mesh(
        new T.SphereGeometry(220, 32, 20),
        new T.ShaderMaterial({
          side: T.BackSide,
          depthWrite: false,
          uniforms: skyUniforms,
          vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main(){ float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y; float f = pow(max(h, 0.0), exponent); gl_FragColor = vec4(mix(bottomColor, topColor, f), 1.0); }'
        })
      );
      sky.frustumCulled = false;
      scene.add(sky);

      // sun / moon discs
      var sunTex = texture(256, 256, function (ctx, w, h) {
        var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,248,226,1)');
        g.addColorStop(0.24, 'rgba(255,236,196,.95)');
        g.addColorStop(0.48, 'rgba(255,220,168,.28)');
        g.addColorStop(1, 'rgba(255,220,168,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      });
      sunSprite = new T.Sprite(new T.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, opacity: 0.95, blending: T.AdditiveBlending }));
      sunSprite.scale.set(22, 22, 1);
      sunSprite.position.set(-62, 76, -110);
      scene.add(sunSprite);

      var moonTex = texture(256, 256, function (ctx, w, h) {
        var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(232,240,255,1)');
        g.addColorStop(0.2, 'rgba(214,229,255,.9)');
        g.addColorStop(0.45, 'rgba(180,205,255,.2)');
        g.addColorStop(1, 'rgba(180,205,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      });
      moonSprite = new T.Sprite(new T.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, opacity: 0, blending: T.AdditiveBlending }));
      moonSprite.scale.set(22, 22, 1);
      moonSprite.position.set(78, 62, -118);
      scene.add(moonSprite);

      // stars
      var starCount = 900;
      var pos = new Float32Array(starCount * 3);
      for (var i = 0; i < starCount; i++) {
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(1 - Math.random() * 1.35);
        var r = 150 + Math.random() * 40;
        pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        pos[i * 3 + 1] = Math.abs(Math.cos(phi)) * r * 0.9 + 8;
        pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      }
      var sg = new T.BufferGeometry();
      sg.setAttribute('position', new T.BufferAttribute(pos, 3));
      stars = new T.Points(sg, new T.PointsMaterial({
        color: 0xe8f1ff, size: 1.9, transparent: true, opacity: 0,
        depthWrite: false, sizeAttenuation: true
      }));
      scene.add(stars);
    }

    // ------------------------------------------------------------------
    // Lights
    // ------------------------------------------------------------------
    function buildLights() {
      hemi = new T.HemisphereLight(0xeaf4ff, 0xd6c5ad, 0.42);
      scene.add(hemi);

      sunLight = new T.DirectionalLight(0xfff3df, 3.5);
      sunLight.position.set(38, 52, 30);
      sunLight.target.position.set(0, 14, 0);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
      sunLight.shadow.camera.left = -34;
      sunLight.shadow.camera.right = 34;
      sunLight.shadow.camera.top = 60;
      sunLight.shadow.camera.bottom = -8;
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 140;
      sunLight.shadow.bias = -0.0007;
      sunLight.shadow.normalBias = 0.035;
      sunLight.shadow.radius = 3;
      scene.add(sunLight);
      scene.add(sunLight.target);

      fillLight = new T.DirectionalLight(0xbcd8ff, 0.12);
      fillLight.position.set(-28, 22, -26);
      scene.add(fillLight);

      carLight = new T.PointLight(0xffd7a0, 0, 10, 2);
      carLight.position.set(0, 1.4, 2.4);
      scene.add(carLight);
    }

    // ------------------------------------------------------------------
    // Ground / island / clouds
    // ------------------------------------------------------------------
    function buildGround() {
      var groundMat = std(0xf1e8d7, { roughness: 1 });
      register(groundMat, 0xf1e8d7, 0x1b2434);
      var plaza = new T.Mesh(new T.CylinderGeometry(19.5, 20.2, 1.0, 64), groundMat);
      plaza.position.y = -0.5;
      plaza.receiveShadow = true;
      scene.add(plaza);

      var rim = new T.Mesh(new T.TorusGeometry(19.6, 0.28, 8, 80), std(0xe2d5c0));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.02;
      rim.receiveShadow = true;
      scene.add(rim);

      // island underside
      var rockMat = flat(0xd9cbb5, { roughness: 1 });
      register(rockMat, 0xd9cbb5, 0x232c3c);
      var rock = new T.Mesh(new T.ConeGeometry(19.2, 9, 10), rockMat);
      rock.position.y = -5.2;
      rock.rotation.x = Math.PI;
      rock.receiveShadow = true;
      scene.add(rock);

      // cloud sea
      var seaTex = texture(512, 512, function (ctx, w, h) {
        var g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(250,247,240,1)');
        g.addColorStop(0.55, 'rgba(244,243,238,.9)');
        g.addColorStop(0.82, 'rgba(232,238,242,.35)');
        g.addColorStop(1, 'rgba(232,238,242,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      });
      var sea = new T.Mesh(new T.CircleGeometry(75, 64), new T.MeshBasicMaterial({ map: seaTex, transparent: true, depthWrite: false }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -7.5;
      scene.add(sea);

      // The old plaza planters / garden / plaque / traffic light occupied the
      // widened road shoulder. They are intentionally removed so the two-lane
      // road stays clear; the entrance gate and WELCOME sign carry the arrival.
    }

    // ------------------------------------------------------------------
    // Road
    // ------------------------------------------------------------------
    function samplePath(count) {
      var pts = [];
      for (var i = 0; i <= count; i++) pts.push(roadPoint(i / count));
      return pts;
    }

    function ribbonGeometry(width, yOffset, thickness) {
      var N = 480;
      var positions = [];
      var indices = [];
      for (var i = 0; i <= N; i++) {
        var t = i / N;
        var p = roadPoint(t);
        var out = outwardAt(t);
        var hw = width / 2;
        positions.push(
          p.x - out.x * hw, p.y + yOffset, p.z - out.z * hw,
          p.x + out.x * hw, p.y + yOffset, p.z + out.z * hw
        );
      }
      for (var s = 0; s < N; s++) {
        var a = s * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    }

    function sideGeometry() {
      var N = 480;
      var thickness = 0.62;
      var hw = ROAD_W / 2;
      var pos = [];
      var idx = [];
      var v = 0;
      function addQuad(p1, p2, p3, p4) {
        pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z, p4.x, p4.y, p4.z);
        idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
        v += 4;
      }
      for (var i = 0; i < N; i++) {
        var t1 = i / N, t2 = (i + 1) / N;
        var p1 = roadPoint(t1), p2 = roadPoint(t2);
        var o1 = outwardAt(t1), o2 = outwardAt(t2);
        // outer wall
        addQuad(
          new T.Vector3(p1.x + o1.x * hw, p1.y, p1.z + o1.z * hw),
          new T.Vector3(p1.x + o1.x * hw, p1.y - thickness, p1.z + o1.z * hw),
          new T.Vector3(p2.x + o2.x * hw, p2.y, p2.z + o2.z * hw),
          new T.Vector3(p2.x + o2.x * hw, p2.y - thickness, p2.z + o2.z * hw)
        );
        // inner wall
        addQuad(
          new T.Vector3(p1.x - o1.x * hw, p1.y - thickness, p1.z - o1.z * hw),
          new T.Vector3(p1.x - o1.x * hw, p1.y, p1.z - o1.z * hw),
          new T.Vector3(p2.x - o2.x * hw, p2.y - thickness, p2.z - o2.z * hw),
          new T.Vector3(p2.x - o2.x * hw, p2.y, p2.z - o2.z * hw)
        );
        // underside
        addQuad(
          new T.Vector3(p1.x - o1.x * hw, p1.y - thickness, p1.z - o1.z * hw),
          new T.Vector3(p2.x - o2.x * hw, p2.y - thickness, p2.z - o2.z * hw),
          new T.Vector3(p1.x + o1.x * hw, p1.y - thickness, p1.z + o1.z * hw),
          new T.Vector3(p2.x + o2.x * hw, p2.y - thickness, p2.z + o2.z * hw)
        );
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }

    function buildRoad() {
      roadCurvePoints = samplePath(300);

      var asphalt = std(COL.asphalt, { roughness: 0.94, metalness: 0 });
      register(asphalt, COL.asphalt, COL.asphaltNight);
      var top = new T.Mesh(ribbonGeometry(ROAD_W, 0, 0), asphalt);
      top.receiveShadow = true;
      top.castShadow = true;
      scene.add(top);
      roadMeshes.push(top);

      var sideMat = std(COL.cream, { roughness: 0.95 });
      register(sideMat, COL.cream, 0x394454);
      var sides = new T.Mesh(sideGeometry(), sideMat);
      sides.receiveShadow = true;
      sides.castShadow = true;
      scene.add(sides);
      roadMeshes.push(sides);

      // center dashes
      var dashMat = new T.MeshBasicMaterial({ color: 0xf7f0e2 });
      register(dashMat, 0xf7f0e2, 0xcdd7dd);
      var dashGeo = new T.PlaneGeometry(0.16, 0.66);
      var count = 300;
      var dashes = new T.InstancedMesh(dashGeo, dashMat, count);
      var dummy = new T.Object3D();
      var q1 = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
      var q2 = new T.Quaternion();
      for (var i = 0; i < count; i++) {
        var t = 0.012 + (i / count) * 0.976;
        var p = roadPoint(t);
        var tan = tangentAt(t);
        q2.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(tan.x, tan.z));
        dummy.position.set(p.x, p.y + 0.025, p.z);
        dummy.quaternion.copy(q2).multiply(q1);
        dummy.updateMatrix();
        dashes.setMatrixAt(i, dummy.matrix);
      }
      dashes.frustumCulled = false;
      scene.add(dashes);

      // white edge strips
      var edgeMat = new T.MeshBasicMaterial({ color: 0xf6efe0 });
      register(edgeMat, 0xf6efe0, 0xb9c3cb);
      [-1, 1].forEach(function (side) {
        var N = 480;
        var pos = [], idx = [];
        var hw = ROAD_W / 2 - 0.23;
        for (var j = 0; j <= N; j++) {
          var t2 = j / N;
          var p2 = roadPoint(t2);
          var o2 = outwardAt(t2);
          var off = hw * side;
          var w = 0.075;
          pos.push(
            p2.x + o2.x * (off - w), p2.y + 0.035, p2.z + o2.z * (off - w),
            p2.x + o2.x * (off + w), p2.y + 0.035, p2.z + o2.z * (off + w)
          );
        }
        for (var k = 0; k < N; k++) {
          var a = k * 2, b = a + 1, c = a + 2, d = a + 3;
          idx.push(a, b, c, b, d, c);
        }
        var eg = new T.BufferGeometry();
        eg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        eg.setIndex(idx);
        eg.computeVertexNormals();
        var em = new T.Mesh(eg, edgeMat);
        scene.add(em);
      });

      // railings + lamps
      buildRailings();
      buildLamps();

      // neon strips
      buildNeon();

      // zebra crossing near the entrance
      var zebraMat = new T.MeshBasicMaterial({ color: 0xf6efe0 });
      register(zebraMat, 0xf6efe0, 0xcdd7dd);
      for (var z = 0; z < 7; z++) {
        var tt = 0.012 + z * 0.0042;
        var zp = roadPoint(tt);
        var ztan = tangentAt(tt);
        var zo = outwardAt(tt);
        var bar = new T.Mesh(new T.PlaneGeometry(ROAD_W - 0.6, 0.34), zebraMat);
        bar.rotation.x = -Math.PI / 2;
        bar.rotation.z = -Math.atan2(ztan.x, ztan.z);
        bar.position.set(zp.x, zp.y + 0.03, zp.z);
        scene.add(bar);
      }
    }

    function offsetCurve(offset, height, end) {
      var last = end == null ? 1 : end;
      var pts = [];
      for (var i = 0; i <= 220; i++) {
        var t = (i / 220) * last;
        var p = roadPoint(t);
        var o = outwardAt(t);
        pts.push(new T.Vector3(p.x + o.x * offset, p.y + height, p.z + o.z * offset));
      }
      return new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.12);
    }

    function offsetCurveSegment(offset, height, t0, t1) {
      var pts = [];
      for (var i = 0; i <= 90; i++) {
        var t = lerp(t0, t1, i / 90);
        var p = roadPoint(t);
        var o = outwardAt(t);
        pts.push(new T.Vector3(p.x + o.x * offset, p.y + height, p.z + o.z * offset));
      }
      return new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
    }

    function addRailRun(side, t0, t1, count, railMat) {
      // The outer guard rail sits on the outboard lip, outside the asphalt;
      // the car's mirror / light cone now has >1 unit of clearance.
      var hw = side === 1 ? ROAD_W / 2 + 0.08 : ROAD_W / 2 - 0.12;
      [0.62, 1.12].forEach(function (h) {
        var curve = offsetCurveSegment(hw * side, h, t0, t1);
        var tube = new T.Mesh(new T.TubeGeometry(curve, 110, 0.042, 5, false), railMat);
        tube.castShadow = true;
        scene.add(tube);
      });
      var postGeo = new T.CylinderGeometry(0.045, 0.045, 1.15, 6);
      var posts = new T.InstancedMesh(postGeo, railMat, count);
      var dummy = new T.Object3D();
      for (var i = 0; i < count; i++) {
        var t = lerp(t0, t1, count === 1 ? 0 : i / (count - 1));
        var p = roadPoint(t);
        var o = outwardAt(t);
        dummy.position.set(p.x + o.x * hw * side, p.y + 0.55, p.z + o.z * hw * side);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        posts.setMatrixAt(i, dummy.matrix);
      }
      posts.castShadow = true;
      posts.frustumCulled = false;
      scene.add(posts);
    }

    function buildRailings() {
      var railMat = std(0xf5eddd, { roughness: 0.7 });
      register(railMat, 0xf5eddd, 0x77899c);

      // Outer side keeps the long guard rail. The inner side is intentionally
      // left open at every shop front, so the entrance steps / tables / chairs
      // replace the old continuous barrier.
      addRailRun(1, 0.008, 0.93, 160, railMat);

      // The last approach to the parking deck gets its missing side rails
      // back. They stop just before the POST OFFICE facade; the deck's own
      // middle fence stays removed.
      addRailRun(1, 0.93, 0.995, 26, railMat);
      addRailRun(-1, 0.93, 0.985, 22, railMat);

      // potted plants on the outer curb
      for (var pi = 0; pi < 14; pi++) {
        var pt = 0.028 + pi * 0.069;
        var pp = roadPoint(pt);
        var po = outwardAt(pt);
        var plant = makePlant(0.3 + (pi % 2) * 0.06, pi % 3 === 0 ? 0xd7a0aa : 0x5f8768);
        plant.position.set(pp.x + po.x * (ROAD_W / 2 + 0.32), pp.y + 0.02, pp.z + po.z * (ROAD_W / 2 + 0.32));
        scene.add(plant);
      }
    }

    function buildLamps() {
      var poleMat = std(0x3b3d42, { roughness: 0.7 });
      register(poleMat, 0x3b3d42, 0x1a202a);
      var headMat = new T.MeshStandardMaterial({ color: 0xfff0cd, emissive: 0xffc27a, emissiveIntensity: 0.1, roughness: 0.4 });
      themed.push({ m: headMat, day: new T.Color(0xfff0cd), night: new T.Color(0xffd39a), eDay: new T.Color(0xffd9a2), eNight: new T.Color(0xffb765), iDay: 0.08, iNight: 2.2 });

      var n = 42;
      var poleGeo = new T.CylinderGeometry(0.065, 0.085, 2.5, 7);
      var armGeo = new T.BoxGeometry(0.65, 0.08, 0.1);
      var headGeo = new T.BoxGeometry(0.5, 0.24, 0.34);
      var poles = new T.InstancedMesh(poleGeo, poleMat, n);
      var arms = new T.InstancedMesh(armGeo, poleMat, n);
      var heads = new T.InstancedMesh(headGeo, headMat, n);
      var dummy = new T.Object3D();
      var glowPos = [];
      for (var i = 0; i < n; i++) {
        var t = 0.02 + (i / (n - 1)) * 0.955;
        var p = roadPoint(t);
        var o = outwardAt(t);
        var tan = tangentAt(t);
        var yaw = Math.atan2(tan.x, tan.z);
        var baseX = p.x + o.x * (ROAD_W / 2 + 0.62);
        var baseZ = p.z + o.z * (ROAD_W / 2 + 0.62);
        dummy.position.set(baseX, p.y + 1.25, baseZ);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
        dummy.position.set(baseX - o.x * 0.3, p.y + 2.5, baseZ - o.z * 0.3);
        dummy.rotation.set(0, yaw, 0); dummy.updateMatrix(); arms.setMatrixAt(i, dummy.matrix);
        dummy.position.set(baseX - o.x * 0.62, p.y + 2.45, baseZ - o.z * 0.62);
        dummy.rotation.set(0, yaw, 0); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
        glowPos.push(baseX - o.x * 0.62, p.y + 2.4, baseZ - o.z * 0.62);
      }
      [poles, arms, heads].forEach(function (m) { m.castShadow = true; m.frustumCulled = false; scene.add(m); });

      var gg = new T.BufferGeometry();
      gg.setAttribute('position', new T.Float32BufferAttribute(glowPos, 3));
      lampGlow = new T.Points(gg, new T.PointsMaterial({
        map: glowTex, color: 0xffbf7a, size: 1.5, transparent: true, opacity: 0,
        depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true
      }));
      scene.add(lampGlow);
    }

    function buildNeon() {
      var hw = ROAD_W / 2 - 0.16;
      var colors = [COL.neonCyan, COL.neonPink];
      [1, -1].forEach(function (side, idx) {
        var curve = offsetCurve(hw * side, 1.16);
        var m = new T.MeshBasicMaterial({ color: colors[idx], transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
        neonMats.push({ m: m, o: 1 });
        var tube = new T.Mesh(new T.TubeGeometry(curve, 300, 0.045, 4, false), m);
        scene.add(tube);
      });
      var pos = [];
      for (var i = 0; i < 260; i++) {
        var t = 0.01 + (i / 259) * 0.98;
        var p = roadPoint(t);
        var o = outwardAt(t);
        pos.push(p.x + o.x * (ROAD_W / 2 - 0.14), p.y + 1.18, p.z + o.z * (ROAD_W / 2 - 0.14));
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      neonGlow = new T.Points(g, new T.PointsMaterial({
        map: glowTex, color: 0x7ff3ee, size: 0.8, transparent: true, opacity: 0,
        depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true
      }));
      scene.add(neonGlow);
    }

    // ------------------------------------------------------------------
    // Tower
    // ------------------------------------------------------------------
    function buildTower() {
      var towerMat = std(COL.cream, { roughness: 0.92 });
      register(towerMat, COL.cream, 0x384354);

      var topY = Y1 + 6.1;
      var segments = 7;
      var segmentH = topY / segments;
      var y = 0;
      for (var i = 0; i < segments; i++) {
        var h = segmentH;
        var rBottom = towerRadius(y);
        var rTop = towerRadius(y + h);
        var seg = new T.Mesh(new T.CylinderGeometry(rTop, rBottom, h, 48, 1, false), towerMat);
        seg.position.y = y + h / 2;
        seg.castShadow = true;
        seg.receiveShadow = true;
        scene.add(seg);
        y += h;
      }

      // floor bands at each stop
      STOP_T.slice(1).forEach(function (t) {
        var p = pathPoint(t);
        var r = towerRadius(p.y) + 0.1;
        var band = new T.Mesh(new T.CylinderGeometry(r + 0.18, r + 0.3, 0.32, 48), std(0xe6dac6));
        band.position.y = p.y - 0.18;
        band.castShadow = true;
        band.receiveShadow = true;
        scene.add(band);
      });

      // base skirt
      var skirt = new T.Mesh(new T.CylinderGeometry(8.15, 9.2, 1.3, 48), std(0xeadfcb));
      skirt.position.y = 0.65;
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      scene.add(skirt);

      // rooftop terrace + pergola + flag
      var deck = new T.Mesh(new T.CylinderGeometry(6.2, 6.1, 0.5, 40), std(0xeee3cf));
      deck.position.y = topY + 0.25;
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      var parapet = new T.Mesh(new T.TorusGeometry(6.05, 0.18, 7, 60), std(0xf7efe0));
      parapet.rotation.x = Math.PI / 2;
      parapet.position.y = topY + 0.55;
      scene.add(parapet);

      var postMat = std(0x5a4a3d);
      for (var k = 0; k < 4; k++) {
        var ang = Math.PI / 4 + k * Math.PI / 2;
        var post = new T.Mesh(new T.BoxGeometry(0.22, 3.1, 0.22), postMat);
        post.position.set(Math.cos(ang) * 3.6, topY + 1.8, Math.sin(ang) * 3.6);
        post.castShadow = true;
        scene.add(post);
      }
      var roof = new T.Mesh(new T.ConeGeometry(5.2, 1.3, 4), std(0xc25850));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = topY + 3.9;
      roof.castShadow = true;
      scene.add(roof);

      // flag
      var flagPole = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 4.2, 6), std(0x4a4038));
      flagPole.position.set(0, topY + 2.4, 0);
      scene.add(flagPole);
      var flag = new T.Mesh(new T.PlaneGeometry(2.0, 1.0), new T.MeshStandardMaterial({ color: 0xb52f45, side: T.DoubleSide, roughness: 0.9 }));
      flag.position.set(1.0, topY + 4.0, 0);
      flag.rotation.y = 0.2;
      scene.add(flag);

      // subtle windows on the back of the tower
      var winMat = new T.MeshStandardMaterial({ color: 0x6e6152, emissive: 0xffc47a, emissiveIntensity: 0, roughness: 0.5 });
      themed.push({ m: winMat, day: new T.Color(0x6e6152), night: new T.Color(0x1d2734), eDay: new T.Color(0x000000), eNight: new T.Color(0xffbd73), iDay: 0, iNight: 1.4 });
      for (var f = 0; f < 30; f++) {
        var wy = 3 + Math.floor(f / 6) * 5.3;
        var wa = Math.PI + 0.3 + (f % 6) * 0.42;
        var wr = towerRadius(wy) + 0.02;
        var win = new T.Mesh(new T.PlaneGeometry(0.55, 1.1), winMat);
        win.position.set(Math.cos(wa) * wr, wy, Math.sin(wa) * wr);
        win.rotation.y = -wa + Math.PI / 2;
        scene.add(win);
      }

      // warm windows on the visible flanks of the tower
      var sideA = [0.22, 0.55, 0.9, 2.05, 2.4, 2.72];
      var sideY = [3.4, 9.2, 15.0, 20.8, 26.6, 32.4];
      sideA.forEach(function (sa) {
        sideY.forEach(function (sy) {
          var sr = towerRadius(sy) + 0.025;
          var sw = new T.Mesh(new T.PlaneGeometry(0.5, 1.05), winMat);
          sw.position.set(Math.cos(sa) * sr, sy, Math.sin(sa) * sr);
          sw.rotation.y = Math.PI / 2 - sa;
          scene.add(sw);
        });
      });

      buildTowerDetails(topY);
    }

    // Soft contact shadow under every floor band, painted on the core. Using a
    // ring (not a decal coplanar with anything) avoids z-fighting; the vertical
    // gradient fades it into the tower so the plates stop reading as floating.
    function buildFloorContactShadows() {
      var shadeTex = texture(8, 128, function (ctx, w, h) {
        var g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(255,255,255,.30)');
        g.addColorStop(0.35, 'rgba(255,255,255,.15)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
      shadeTex.generateMipmaps = false;
      shadeTex.minFilter = T.LinearFilter;
      var shadeMat = new T.MeshBasicMaterial({
        map: shadeTex,
        color: 0x1c232c,
        transparent: true,
        depthWrite: false,
        toneMapped: false
      });
      register(shadeMat, 0x1c232c, 0x05080d);
      var bandH = 2.0;
      STOP_T.slice(1).forEach(function (t) {
        var p = pathPoint(t);
        var top = p.y - 0.33;
        var r = towerRadius(top - bandH) + 0.045;
        var ring = new T.Mesh(new T.CylinderGeometry(r, r, bandH, 48, 1, true), shadeMat);
        ring.position.y = top - bandH / 2;
        ring.renderOrder = 1;
        scene.add(ring);
      });
    }

    function buildTowerDetails(topY) {
      var seamMat = std(0xe2d4be, { roughness: 0.95 });
      register(seamMat, 0xe2d4be, 0x2c3545);
      for (var i = 0; i < 12; i++) {
        var a = (i / 12) * Math.PI * 2 + 0.26;
        var r = towerRadius(18) + 0.03;
        var seam = new T.Mesh(new T.BoxGeometry(0.08, topY - 1.2, 0.08), seamMat);
        seam.position.set(Math.cos(a) * r, topY / 2, Math.sin(a) * r);
        seam.castShadow = true;
        scene.add(seam);
      }

      // ground-floor entrance, tucked under the first shop
      var e = new T.Group();
      e.position.set(0, 0, 7.36);
      scene.add(e);
      var trim = std(0xf7efe0, { roughness: 0.85 });
      register(trim, 0xf7efe0, 0x3a4554);
      var dark = std(0x2a2b30, { roughness: 0.8 });
      register(dark, 0x2a2b30, 0x11151d);

      addBox(e, 5.3, 0.32, 0.5, trim, 0, 4.35, 0.12);
      addBox(e, 0.32, 4.35, 0.5, trim, -2.49, 2.17, 0.12);
      addBox(e, 0.32, 4.35, 0.5, trim, 2.49, 2.17, 0.12);
      addBox(e, 4.3, 3.9, 0.16, dark, 0, 1.95, 0.12);
      var doorGlow = new T.Mesh(new T.PlaneGeometry(3.8, 3.3), new T.MeshBasicMaterial({ color: 0xffc17a, transparent: true, opacity: 0.32 }));
      doorGlow.position.set(0, 1.85, 0.22);
      e.add(doorGlow);
      [-1.15, 0, 1.15].forEach(function (x) {
        addBox(e, 0.07, 3.5, 0.08, trim, x, 1.85, 0.26);
      });
      addBox(e, 4.0, 0.07, 0.08, trim, 0, 2.55, 0.26);
      // canopy
      addBox(e, 5.7, 0.16, 1.35, trim, 0, 4.55, 0.55);
      // sign
      var signTex = texture(1024, 200, function (ctx, w, h) {
        ctx.fillStyle = '#f3e7cf'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#2b3038'; ctx.globalAlpha = 0.25; ctx.lineWidth = 3; ctx.strokeRect(12, 12, w - 24, h - 24); ctx.globalAlpha = 1;
        ctx.fillStyle = '#2b3038'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '500 76px Georgia, serif'; ctx.fillText('WANG HANZHI', w / 2, 84);
        ctx.fillStyle = '#b52f45'; ctx.font = '500 30px "Microsoft YaHei", sans-serif'; ctx.fillText('王翰芝 · 3D CURRICULUM VITAE', w / 2, 144);
      });
      signTex.generateMipmaps = false;
      signTex.minFilter = T.LinearFilter;
      var sign = new T.Mesh(new T.PlaneGeometry(4.5, 0.88), new T.MeshBasicMaterial({ map: signTex, toneMapped: false }));
      sign.position.set(0, 5.1, 0.28);
      e.add(sign);
      // wall lamps
      [-2.35, 2.35].forEach(function (x) {
        var lamp = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), new T.MeshStandardMaterial({ color: 0xffe0ad, emissive: 0xffb45e, emissiveIntensity: 1.6 }));
        lamp.position.set(x, 3.55, 0.32);
        e.add(lamp);
      });
      // topiary
      var p1 = makePlant(0.5, 0x4f7a55); p1.position.set(-3.0, 0, 0.8); e.add(p1);
      var p2 = makePlant(0.42, 0x6f9d7c); p2.position.set(3.0, 0, 0.8); e.add(p2);

      // paving rings on the plaza
      var ringMat = new T.MeshBasicMaterial({ color: 0xded1ba, transparent: true, opacity: 0.55 });
      [11.5, 14.5, 17.5].forEach(function (rr) {
        var ring = new T.Mesh(new T.RingGeometry(rr, rr + 0.05, 96), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        scene.add(ring);
      });

      // rooftop planting + water tank
      var tank = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 1.5, 12), std(0xd8cbb5));
      tank.position.set(-2.6, topY + 1.3, 1.4);
      tank.castShadow = true;
      scene.add(tank);
      var t1 = makePlant(0.55, 0x5f8768); t1.position.set(2.4, topY + 0.5, 1.6); scene.add(t1);
      var t2 = makePlant(0.4, 0x7d9d7a); t2.position.set(3.0, topY + 0.5, -1.2); scene.add(t2);
    }

    // ------------------------------------------------------------------
    // Shops
    // ------------------------------------------------------------------
    function addBox(parent, w, h, d, mat, x, y, z) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function addCyl(parent, r1, r2, h, seg, mat, x, y, z) {
      var m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function shopMaterials(section) {
      var accent = section.accent;
      var body = std(accent, { roughness: 0.85 });
      register(body, accent, 0x2a3242);
      var trim = std(0xf6efe2, { roughness: 0.85 });
      register(trim, 0xf6efe2, 0x36404f);
      var dark = std(0x2a2b30, { roughness: 0.8 });
      register(dark, 0x2a2b30, 0x11151d);
      var glass = new T.MeshStandardMaterial({
        color: 0x3a2f26, emissive: 0xffb45e, emissiveIntensity: 0.4,
        roughness: 0.24, metalness: 0.1
      });
      register(glass, 0x3a2f26, 0x1b1712, { eDay: 0xffb45e, eNight: 0xffa451, iDay: 0.4, iNight: 1.5 });
      return { body: body, trim: trim, dark: dark, glass: glass };
    }

    function buildShop(section, index) {
      var t = STOP_T[index];
      var p = pathPoint(t);
      var out = outwardAt(t);
      var g = new T.Group();
      var gy = p.y;
      g.position.set(out.x * towerRadius(gy), gy, out.z * towerRadius(gy));
      g.rotation.y = Math.atan2(out.x, out.z);
      scene.add(g);
      shopGroups.push(g);

      var mats = shopMaterials(section);
      var bodyDepth = 2.55;
      var bodyW = 8.0, bodyH = 3.85;

      // main body
      addBox(g, bodyW, bodyH, bodyDepth, mats.body, 0, bodyH / 2, bodyDepth / 2);
      // corner pilasters
      [-1, 1].forEach(function (s) {
        addBox(g, 0.28, bodyH + 0.1, 0.3, mats.trim, s * (bodyW / 2 - 0.05), bodyH / 2, bodyDepth + 0.06);
      });
      // top cornice
      addBox(g, bodyW + 0.4, 0.28, bodyDepth + 0.45, mats.trim, 0, bodyH + 0.08, bodyDepth / 2 + 0.1);
      // base step
      addBox(g, bodyW + 0.5, 0.22, bodyDepth + 0.55, mats.trim, 0, 0.11, bodyDepth / 2 + 0.14);
      // terrace into the road
      addBox(g, bodyW + 0.3, 0.18, 0.4, mats.trim, 0, 0.1, bodyDepth + 0.1);

      // facade
      addBox(g, bodyW - 0.5, 2.75, 0.12, mats.body, 0, 1.48, bodyDepth + 0.02);
      // window
      var win = addBox(g, 3.05, 1.5, 0.1, mats.glass, -0.85, 2.0, bodyDepth + 0.11);
      // window mullions
      [-0.85 - 1.0, -0.85, -0.85 + 1.0].forEach(function (wx) {
        addBox(g, 0.07, 1.55, 0.08, mats.trim, wx, 2.0, bodyDepth + 0.18);
      });
      addBox(g, 3.1, 0.07, 0.08, mats.trim, -0.85, 2.0, bodyDepth + 0.18);
      // warm window glow
      var winGlow = new T.Mesh(new T.PlaneGeometry(2.95, 1.38), new T.MeshBasicMaterial({
        color: 0xffc486, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false
      }));
      winGlow.position.set(-0.85, 2.0, bodyDepth + 0.21);
      g.add(winGlow);
      // door
      addBox(g, 1.25, 2.3, 0.1, mats.dark, 1.9, 1.16, bodyDepth + 0.12);
      var doorLight = new T.Mesh(new T.PlaneGeometry(0.85, 1.75), mats.glass);
      doorLight.position.set(1.9, 1.22, bodyDepth + 0.2);
      g.add(doorLight);
      var knob = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshStandardMaterial({ color: 0xd9b26a, metalness: 0.6, roughness: 0.3 }));
      knob.position.set(1.42, 1.25, bodyDepth + 0.2);
      g.add(knob);

      // sign
      // The POST OFFICE board is the one sign the parking P-sign covered on
      // the cover sightline (it reads "P D OFFICE"). Lift that board just
      // 0.7 so it sits over the cornice, and lengthen its side brackets into
      // two short supports. The lettering, sign colour and palette are untouched.
      var signLift = section.id === 'contact' ? 0.7 : 0;
      var signY = bodyH + 0.78 + signLift;
      var tex = signTexture(section.shop, section.no, section.sign, section.ink);
      var signMat = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, toneMapped: false });
      var signBack = addBox(g, bodyW - 0.2, 1.46, 0.16, mats.trim, 0, signY, bodyDepth + 0.08);
      var sign = new T.Mesh(new T.PlaneGeometry(bodyW - 0.9, 1.2), signMat);
      sign.position.set(0, signY, bodyDepth + 0.28);
      sign.castShadow = true;
      g.add(sign);
      var signGlow = new T.Sprite(new T.SpriteMaterial({
        map: glowTex, color: new T.Color(section.accent), transparent: true, opacity: 0,
        blending: T.AdditiveBlending, depthWrite: false
      }));
      signGlow.scale.set(bodyW + 2.8, 3.2, 1);
      signGlow.position.set(0, signY, bodyDepth + 0.02);
      g.add(signGlow);
      signGlows.push(signGlow);
      // sign brackets / supports
      [-1, 1].forEach(function (s) {
        if (signLift) {
          // from just inside the cornice up to just inside the raised board
          addBox(g, 0.1, signLift - 0.07, 0.1, mats.dark, s * (bodyW / 2 - 0.3), bodyH + 0.135 + signLift / 2, bodyDepth + 0.18);
        } else {
          addBox(g, 0.09, 0.62, 0.09, mats.dark, s * (bodyW / 2 - 0.3), bodyH + 0.88, bodyDepth + 0.18);
        }
      });

      // awning
      var awning = new T.Mesh(
        new T.BoxGeometry(bodyW - 0.65, 0.16, 1.0),
        new T.MeshStandardMaterial({ map: stripeTexture('#f7f0e2', section.sign), roughness: 0.85 })
      );
      awning.position.set(-0.2, 3.15, bodyDepth + 0.55);
      awning.rotation.x = -0.22;
      awning.castShadow = true;
      g.add(awning);

      // hanging lamp above the door
      var lampArm = addBox(g, 0.55, 0.06, 0.06, mats.dark, 2.4, 3.12, bodyDepth + 0.35);
      var lampShade = addCyl(g, 0.02, 0.24, 0.28, 10, mats.dark, 2.62, 3.01, bodyDepth + 0.55);
      var bulb = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshStandardMaterial({ color: 0xffdfa8, emissive: 0xffb35f, emissiveIntensity: 1.2 }));
      bulb.position.set(2.62, 2.88, bodyDepth + 0.55);
      g.add(bulb);

      // shop-specific props
      if (section.id === 'education') buildLibraryProps(g, mats, bodyDepth);
      if (section.id === 'work') buildMarketProps(g, mats, bodyDepth);
      if (section.id === 'projects') buildTechProps(g, mats, bodyDepth);
      if (section.id === 'portfolio') buildGalleryProps(g, mats, bodyDepth);
      if (section.id === 'awards') buildStudioProps(g, mats, bodyDepth);
      if (section.id === 'contact') buildPostProps(g, mats, bodyDepth);
      buildStationFront(g, section.id, mats, bodyDepth);

      // warm light
      var light = new T.PointLight(0xffbd7a, 0, 9, 2);
      light.position.set(0, 2.3, bodyDepth + 1.0);
      g.add(light);
      g.userData.light = light;

      // hit target (taller on the lifted POST OFFICE board)
      var hit = new T.Mesh(
        new T.BoxGeometry(bodyW + 1.2, 5.9 + signLift, bodyDepth + 2.2),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      hit.position.set(0, 2.55 + signLift / 2, bodyDepth / 2 + 0.5);
      hit.userData.stop = index;
      g.add(hit);
      hitMeshes.push(hit);

      return g;
    }

    function buildLibraryProps(g, mats, d) {
      var bookColors = [0x8c3b3b, 0x35605a, 0xc59a4a, 0x445a7a, 0x7a4a5e];
      for (var i = 0; i < 10; i++) {
        var b = new T.Mesh(new T.BoxGeometry(0.11, 0.38 + (i % 3) * 0.05, 0.26), new T.MeshStandardMaterial({ color: bookColors[i % 5], roughness: 0.85 }));
        b.position.set(-1.95 + i * 0.12, 2.25, d + 0.22);
        g.add(b);
      }
      // a small stack by the door
      for (var j = 0; j < 4; j++) {
        var s = new T.Mesh(new T.BoxGeometry(0.5, 0.09, 0.35), new T.MeshStandardMaterial({ color: bookColors[j], roughness: 0.9 }));
        s.position.set(-2.45, 0.28 + j * 0.1, d + 0.12);
        s.rotation.y = 0.1 * j;
        s.castShadow = true;
        g.add(s);
      }
    }

    function buildMarketProps(g, mats, d) {
      var crate = std(0x9b6b3f, { roughness: 0.95 });
      register(crate, 0x9b6b3f, 0x3a2c22);
      for (var i = 0; i < 3; i++) {
        var c = addBox(g, 0.85, 0.3, 0.6, crate, -2.2 + i * 0.95, 0.15, d + 0.08);
        c.rotation.y = 0.1;
        for (var j = 0; j < 3; j++) {
          var fruit = new T.Mesh(new T.IcosahedronGeometry(0.13, 0), new T.MeshStandardMaterial({ color: [0xd4673f, 0xd9a441, 0x7f9c5e][j], roughness: 0.7 }));
          fruit.position.set(-2.52 + i * 0.95 + j * 0.28, 0.35, d + 0.08);
          g.add(fruit);
        }
      }
    }

    function buildTechProps(g, mats, d) {
      // small screens
      for (var i = 0; i < 2; i++) {
        var sc = new T.Mesh(new T.PlaneGeometry(0.9, 0.55), new T.MeshBasicMaterial({ color: i ? 0x58e6df : 0xffb35f, transparent: true, opacity: 0.85 }));
        sc.position.set(-2.1 + i * 1.1, 2.7, d + 0.21);
        g.add(sc);
      }
      // antenna / dish
      var pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 1.8, 6), mats.trim);
      pole.position.set(2.4, 4.6, d + 0.4); g.add(pole);
      var dish = new T.Mesh(new T.SphereGeometry(0.42, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xdfe6e4, side: T.DoubleSide, roughness: 0.6 }));
      dish.position.set(2.4, 5.4, d + 0.4); dish.rotation.x = -0.6; g.add(dish);
      // pipes
      var pipe = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 3.2, 6), mats.dark);
      pipe.position.set(-2.75, 2.2, d + 0.25); g.add(pipe);
    }

    function buildGalleryProps(g, mats, d) {
      var screenDraws = [
        function (ctx, w, h) {
          ctx.fillStyle = '#1a2229'; ctx.fillRect(0, 0, w, h);
          for (var y = 0; y < 8; y++) {
            for (var x = 0; x < 8; x++) {
              ctx.fillStyle = (x + y) % 3 === 0 ? '#ff7b58' : '#3a2520';
              ctx.beginPath(); ctx.arc(12 + x * 19, 12 + y * 13, 4, 0, Math.PI * 2); ctx.fill();
            }
          }
        },
        function (ctx, w, h) {
          ctx.fillStyle = '#1a2229'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#ffb45e'; ctx.font = '700 74px "Courier New", monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('07', w / 2, h / 2 + 4);
        },
        function (ctx, w, h) {
          ctx.fillStyle = '#1a2229'; ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#6fe2c8'; ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(12, 88);
          ctx.bezierCurveTo(45, 20, 70, 110, 100, 50);
          ctx.bezierCurveTo(120, 16, 138, 90, 160, 46);
          ctx.stroke();
          ctx.fillStyle = '#ffb45e';
          ctx.fillRect(12, 104, 70, 3);
        }
      ];
      for (var i = 0; i < 3; i++) {
        var tex = texture(160, 120, screenDraws[i]);
        tex.generateMipmaps = false;
        var frame = addBox(g, 0.72, 0.56, 0.08, mats.dark, -2.1 + i * 0.78, 2.28, d + 0.14);
        var screen = new T.Mesh(new T.PlaneGeometry(0.62, 0.46), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
        screen.position.set(-2.1 + i * 0.78, 2.28, d + 0.19);
        g.add(screen);
      }
      // seating and sculpture plinths now live in buildStationFront
    }

    function buildStudioProps(g, mats, d) {
      // vinyl records
      for (var i = 0; i < 3; i++) {
        var rec = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 0.04, 24), new T.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.35 }));
        rec.rotation.z = Math.PI / 2;
        rec.position.set(-2.2, 1.4 + i * 0.9, d + 0.4);
        g.add(rec);
        var label = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.045, 20), new T.MeshStandardMaterial({ color: 0xd7a0aa }));
        label.rotation.z = Math.PI / 2;
        label.position.copy(rec.position);
        g.add(label);
      }
      // stage lights
      var pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.6, 6), mats.dark);
      pole.position.set(2.55, 4.4, d + 0.2); g.add(pole);
      var head = new T.Mesh(new T.ConeGeometry(0.3, 0.45, 10, 1, true), new T.MeshStandardMaterial({ color: 0xf0d7a8, emissive: 0xffc27a, emissiveIntensity: 0.5, side: T.DoubleSide }));
      head.position.set(2.55, 5.15, d + 0.2); g.add(head);
    }

    // Each shop gets its own doorstep / outdoor furniture instead of the old
    // continuous inner guard rail. Everything stays within d+0.38 so the car
    // (inner edge at radius ≈10.95) never touches it.
    function buildStationFront(g, id, mats, d) {
      var wood = std(0x9b6b45, { roughness: 0.9 });
      register(wood, 0x9b6b45, 0x3a2c22);
      var stone = std(0xd8cab5, { roughness: 0.95 });
      register(stone, 0xd8cab5, 0x3a4552);
      var dark = std(0x3b3d42, { roughness: 0.7 });
      register(dark, 0x3b3d42, 0x1a202a);
      var redC = std(0xb5523b, { roughness: 0.8 });
      var stepZ = d + 0.08;

      function doorStep(w, depth, color, y) {
        addBox(g, w, .12, depth, color, 1.9, (y == null ? .06 : y), stepZ);
      }
      function bench(x, color, w) {
        w = w || 1.5;
        addBox(g, w, .12, .36, color, x, .45, d + .15);
        addBox(g, w, .38, .08, color, x, .67, d - .01);
        [-w * .38, w * .38].forEach(function (dx) {
          addBox(g, .1, .38, .3, color, x + dx, .23, d + .15);
        });
      }
      function stool(x, color) {
        addCyl(g, .18, .2, .42, 8, color, x, .21, d + .17);
      }
      function table(x, color, r) {
        addCyl(g, r || .42, r || .42, .08, 12, color, x, .72, d + .17);
        addCyl(g, .05, .06, .68, 8, color, x, .34, d + .17);
      }
      function plant(x, s) {
        var pl = makePlant(s || .28, 0x5f8768);
        pl.position.set(x, .18, d + .16);
        g.add(pl);
      }
      function bannerIcon() {
        var white = new T.MeshBasicMaterial({ color: 0xf8f1e3 });
        var bg = new T.Mesh(new T.PlaneGeometry(.82, 1.35), mats.body);
        bg.position.set(-3.55, 3.45, d + .075);
        g.add(bg);
        var by = 3.45, bz = d + .085;
        if (id === 'education') {
          [3.62, 3.45, 3.28].forEach(function (yy) {
            var b = new T.Mesh(new T.BoxGeometry(.42, .055, .015), white);
            b.position.set(-3.55, yy, bz); g.add(b);
          });
        } else if (id === 'work') {
          var fruit = new T.Mesh(new T.IcosahedronGeometry(.16, 0), white);
          fruit.position.set(-3.55, 3.55, bz); g.add(fruit);
          var leaf = new T.Mesh(new T.BoxGeometry(.18, .05, .015), white);
          leaf.position.set(-3.48, 3.75, bz); leaf.rotation.z = -.4; g.add(leaf);
        } else if (id === 'projects') {
          var chip = new T.Mesh(new T.PlaneGeometry(.3, .3), white);
          chip.position.set(-3.55, 3.48, bz); g.add(chip);
          [-.12, 0, .12].forEach(function (dx) {
            var pin = new T.Mesh(new T.BoxGeometry(.045, .12, .015), white);
            pin.position.set(-3.55 + dx, 3.36, bz); g.add(pin);
          });
        } else if (id === 'portfolio') {
          [[0, .2, .36, .045], [0, -.2, .36, .045], [-.18, 0, .045, .36], [.18, 0, .045, .36]].forEach(function (q) {
            var f = new T.Mesh(new T.BoxGeometry(q[2], q[3], .015), white);
            f.position.set(-3.55 + q[0], 3.48 + q[1], bz); g.add(f);
          });
        } else if (id === 'awards') {
          var note = new T.Mesh(new T.RingGeometry(.12, .18, 20), white);
          note.position.set(-3.55, 3.5, bz); g.add(note);
          var stem = new T.Mesh(new T.BoxGeometry(.04, .38, .015), white);
          stem.position.set(-3.4, 3.68, bz); g.add(stem);
        } else if (id === 'contact') {
          var env = new T.Mesh(new T.PlaneGeometry(.48, .3), white);
          env.position.set(-3.55, 3.42, bz); g.add(env);
          var flap = new T.Mesh(new T.BoxGeometry(.42, .025, .015), new T.MeshBasicMaterial({ color: 0xb5523b }));
          flap.position.set(-3.55, 3.42, bz + .01); flap.rotation.z = .5; g.add(flap);
        } else {
          var ring = new T.Mesh(new T.RingGeometry(.14, .2, 20), white);
          ring.position.set(-3.55, 3.5, bz); g.add(ring);
          var dot = new T.Mesh(new T.CircleGeometry(.05, 12), white);
          dot.position.set(-3.55, 3.5, bz + .005); g.add(dot);
        }
      }
      bannerIcon();

      if (id === 'profile') {
        addBox(g, 2.1, .035, .55, redC, 1.9, .04, d + .22);
        bench(-2.35, wood, 1.6);
        plant(2.9, .34);
        plant(3.35, .26);
        doorStep(1.75, .3, stone, .09);
        // welcome board, tall enough to read over the car
        addBox(g, .08, 1.9, .08, dark, -3.4, .95, d + .14);
        addBox(g, .9, .52, .08, stone, -3.4, 1.72, d + .14);
      } else if (id === 'education') {
        doorStep(1.9, .34, stone, .08);
        bench(-0.4, wood, 1.7);
        table(-3.35, wood, .32);
        stool(-2.75, dark);
        // book return cart by the door
        addBox(g, .8, .55, .35, wood, 2.85, .31, d + .14);
        addBox(g, .7, .06, .3, dark, 2.85, .61, d + .14);
        // oversized book stack on the left
        addBox(g, .95, .22, .62, std(0x8c3b3b), -3.35, .2, d + .15).rotation.y = .12;
        addBox(g, .82, .2, .56, std(0x35605a), -3.3, .41, d + .15).rotation.y = -.08;
        addBox(g, .7, .18, .5, std(0xc59a4a), -3.36, .6, d + .15).rotation.y = .16;
        addBox(g, .55, .16, .42, std(0x445a7a), -3.32, .77, d + .15).rotation.y = -.1;
      } else if (id === 'work') {
        doorStep(1.7, .32, wood, .08);
        table(-3.35, wood, .42);
        addBox(g, 1.15, .08, .46, wood, -3.35, .78, d + .13);
        stool(-2.55, dark);
        stool(-1.55, dark);
        addBox(g, .55, .32, .4, wood, 2.8, .2, d + .12);
        // small market parasol at the outer corner
        addCyl(g, .035, .04, 2.3, 7, dark, -3.35, 1.15, d + .13);
        var canopy = new T.Mesh(new T.ConeGeometry(.88, .3, 9, 1, true), new T.MeshStandardMaterial({ color: 0xd7a0aa, side: T.DoubleSide, roughness: .85 }));
        canopy.position.set(-3.35, 2.34, d + .13); g.add(canopy);
        // menu board by the door
        addBox(g, .7, .9, .08, dark, 3.35, .62, d + .13).rotation.x = -.12;
        addBox(g, .58, .06, .06, stone, 3.35, 1.08, d + .13);
      } else if (id === 'projects') {
        doorStep(1.55, .3, dark, .08);
        // slim standing desk with a monitor
        addBox(g, 1.5, .06, .4, dark, -2.45, .78, d + .12);
        addBox(g, .08, .72, .3, dark, -3.15, .4, d + .12);
        addBox(g, .08, .72, .3, dark, -1.75, .4, d + .12);
        var mon = new T.Mesh(new T.PlaneGeometry(.52, .32), new T.MeshBasicMaterial({ color: 0x58e6df }));
        mon.position.set(-2.45, 1.02, d + .33);
        g.add(mon);
        stool(-1.35, dark);
        // antenna mast on the left, glowing panel on the right
        addCyl(g, .035, .05, 2.25, 7, dark, -3.35, 1.12, d + .12);
        addBox(g, .55, .12, .14, dark, -3.35, 2.28, d + .12);
        addBox(g, .08, .6, .08, dark, -3.35, 2.0, d + .12);
        addBox(g, .07, 1.55, .07, dark, 3.4, .88, d + .12);
        addBox(g, .5, .9, .07, new T.MeshBasicMaterial({ color: 0x58e6df }), 3.4, 1.35, d + .16);
      } else if (id === 'portfolio') {
        addBox(g, 2.4, .035, .62, redC, 1.9, .04, d + .24);
        doorStep(2.0, .38, stone, .09);
        // two sculpture pedestals replace the old gallery rail
        [-2.35, -3.25].forEach(function (x, i) {
          addBox(g, .42, .82, .34, stone, x, .45, d + .15);
          var sculpt = new T.Mesh(new T.IcosahedronGeometry(i ? .19 : .23, 0), std(i ? 0xd7a0aa : 0x2f6f63));
          sculpt.position.set(x, .95, d + .15);
          sculpt.rotation.set(.4, .7, .1);
          g.add(sculpt);
        });
        bench(-1.2, wood, 1.4);
        // taller signature sculpture on the left
        addBox(g, .55, 1.15, .42, stone, -3.75, .6, d + .14);
        var tallSculpt = new T.Mesh(new T.IcosahedronGeometry(.34, 0), std(0xb5523b));
        tallSculpt.position.set(-3.75, 1.52, d + .14);
        tallSculpt.rotation.set(.5, .4, .2);
        g.add(tallSculpt);
      } else if (id === 'awards') {
        doorStep(1.7, .32, dark, .08);
        // amp + drum stool
        addBox(g, .72, .6, .42, dark, -2.65, .34, d + .13);
        addCyl(g, .38, .38, .5, 12, redC, -3.45, .29, d + .15);
        addCyl(g, .32, .32, .04, 12, dark, -3.45, .56, d + .15);
        stool(-1.85, wood);
        // mic stand and amp stack
        addCyl(g, .03, .04, 2.05, 7, dark, 3.35, 1.03, d + .12);
        addCyl(g, .09, .09, .16, 8, dark, 3.35, 2.1, d + .12);
        addBox(g, .62, .5, .4, dark, 2.95, .27, d + .13);
        addBox(g, .5, .35, .34, dark, 2.95, .73, d + .13);
      } else if (id === 'contact') {
        doorStep(1.7, .32, stone, .08);
        bench(-1.0, wood, 1.55);
        // parcel cart
        addBox(g, .8, .5, .4, wood, 3.4, .28, d + .14);
        addBox(g, .7, .06, .32, dark, 3.4, .56, d + .14);
        [3.1, 3.7].forEach(function (x) {
          var wheel = new T.Mesh(new T.CylinderGeometry(.1, .1, .08, 10), dark);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(x, .12, d + .34);
          g.add(wheel);
        });
        plant(-2.8, .28);
        // tall post pillar / clock by the parcel cart
        addBox(g, .18, 1.9, .18, dark, -3.45, .97, d + .13);
        var clock = new T.Mesh(new T.CircleGeometry(.32, 20), new T.MeshBasicMaterial({ color: 0xf6efe2 }));
        clock.position.set(-3.45, 1.67, d + .23);
        g.add(clock);
      }
    }

    function buildPostProps(g, mats, d) {
      // mailbox
      var post = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.2, 6), mats.dark);
      post.position.set(2.45, 0.6, d + 0.12); g.add(post);
      var box = new T.Mesh(new T.BoxGeometry(0.6, 0.55, 0.42), new T.MeshStandardMaterial({ color: 0xb5523b, roughness: 0.75 }));
      box.position.set(2.45, 1.25, d + 0.12); box.castShadow = true; g.add(box);
      var slot = new T.Mesh(new T.BoxGeometry(0.32, 0.04, 0.02), mats.dark);
      slot.position.set(2.45, 1.38, d + 0.33); g.add(slot);
      // parcels
      for (var i = 0; i < 3; i++) {
        var par = new T.Mesh(new T.BoxGeometry(0.45 - i * 0.06, 0.3, 0.4), new T.MeshStandardMaterial({ color: [0xc9a06a, 0xd9c2a0, 0xb98b5e][i], roughness: 0.9 }));
        par.position.set(-2.4 + i * 0.14, 0.17 + i * 0.3, d + 0.12);
        par.rotation.y = i * 0.3;
        par.castShadow = true;
        g.add(par);
      }
      // clock
      var clock = new T.Mesh(new T.CircleGeometry(0.34, 24), new T.MeshStandardMaterial({ color: 0xf7f0e2 }));
      clock.position.set(-2.4, 3.3, d + 0.22); g.add(clock);
      var hand = new T.Mesh(new T.PlaneGeometry(0.02, 0.24), mats.dark);
      hand.position.set(-2.4, 3.38, d + 0.23); hand.rotation.z = 0.5; g.add(hand);
    }

    function makePlant(size, color) {
      var g = new T.Group();
      var pot = new T.Mesh(new T.CylinderGeometry(size * 0.55, size * 0.42, size * 0.7, 10), std(0xb9784f));
      pot.position.y = size * 0.35; pot.castShadow = true; g.add(pot);
      var foliage = new T.Mesh(new T.IcosahedronGeometry(size, 0), flat(color));
      foliage.position.y = size * 1.35; foliage.scale.y = 1.25; foliage.castShadow = true; g.add(foliage);
      return g;
    }

    function buildShops() {
      var secs = window.CV.sections.slice(1);
      secs.forEach(function (section, i) {
        buildShop(section, i + 1);
      });
      // a lobby kiosk on the ground floor, for stop 0
      buildLobby();
    }

    function buildLobby() {
      var g = new T.Group();
      g.position.set(-3.3, 0, 8.6);
      g.rotation.y = Math.atan2(-3.3, 8.6);
      scene.add(g);
      var wall = std(0xece1cd, { roughness: 0.9 });
      register(wall, 0xece1cd, 0x2c3545);
      var trim = std(0xf8f1e4);
      register(trim, 0xf8f1e4, 0x3a4554);
      addBox(g, 4.2, 2.9, 1.2, wall, 0, 1.45, 0);
      addBox(g, 4.5, 0.28, 1.4, trim, 0, 3.0, 0.05);
      addBox(g, 3.6, 0.12, 1.55, trim, 0, 3.18, 0.15);
      // sign
      var tex = signTexture('LOBBY', '00', '#f3e7cf', '#2b3038');
      addBox(g, 3.9, 0.8, 0.14, trim, 0, 3.62, 0.05);
      var sign = new T.Mesh(new T.PlaneGeometry(3.7, 0.62), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
      sign.position.set(0, 3.62, 0.14);
      g.add(sign);
      // door
      var door = addBox(g, 1.3, 2.4, 0.1, std(0x2a2b30), 0, 1.2, 0.62);
      var light = new T.Mesh(new T.PlaneGeometry(0.9, 1.7), new T.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45e, emissiveIntensity: 0.35 }));
      light.position.set(0, 1.35, 0.69);
      g.add(light);
      // planters
      var pl = makePlant(0.45, 0x5c8562); pl.position.set(-1.65, 0, 0.9); g.add(pl);
      var pl2 = makePlant(0.35, 0x7d9d7a); pl2.position.set(1.7, 0, 0.85); g.add(pl2);
    }

    // ------------------------------------------------------------------
    // Parking deck at the final stop
    // ------------------------------------------------------------------
    function buildParkingDeck() {
      var y = Y1;
      var deck = new T.Group();
      deck.position.set(0, y, 14.5);
      scene.add(deck);

      var cream = std(0xefe5d3, { roughness: 0.92 });
      register(cream, 0xefe5d3, 0x2f3a49);
      var asphalt = std(0x2c2d35, { roughness: 0.95 });
      register(asphalt, 0x2c2d35, 0x11151d);
      var line = new T.MeshBasicMaterial({ color: 0xf7f0e2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      register(line, 0xf7f0e2, 0xb9c3cb);
      var red = std(0xb5523b, { roughness: 0.8 });

      // deck slab + asphalt surface, inside the top of the spiral
      // slab top sits 2 cm below the asphalt; avoids coplanar z-fighting
      addBox(deck, 11.2, 0.32, 9.0, cream, 0, -0.18, 0);
      addBox(deck, 10.9, 0.04, 8.8, asphalt, 0, 0.0, 0);

      // low side curbs
      [-5.45, 5.45].forEach(function (x) {
        addBox(deck, 0.18, 0.3, 9.0, cream, x, 0.12, 0);
      });

      // parking bay lines; lifted clear of the asphalt and polygon-offset
      [-3.2, 0, 3.2].forEach(function (x) {
        addBox(deck, 0.07, 0.012, 3.4, line, x, 0.035, 0.05);
      });
      addBox(deck, 6.6, 0.012, 0.07, line, 0, 0.035, 1.78);
      addBox(deck, 6.6, 0.012, 0.07, line, 0, 0.035, -1.68);

      // low striped barrier at the open edge
      addBox(deck, 11.0, 0.18, 0.18, cream, 0, 0.16, 4.25);
      for (var i = 0; i < 6; i++) {
        addBox(deck, 1.75, 0.34, 0.12, i % 2 ? cream : red, -4.55 + i * 1.82, 0.42, 4.25);
      }
      addBox(deck, 11.0, 0.04, 0.06, line, 0, 0.62, 4.25);

      // The deck itself stays open between the parking bays; only the front
      // barrier and the low side curbs remain. The missing rails belong to
      // the road approach before the deck, not across the parking surface.

      // P sign. It sat exactly on the cover's sightline to the POST OFFICE
      // board; it is now at the platform's outer right corner, 0.6 lower, so
      // the board's lettering clears it while the sign stays on the deck.
      var pole = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 1.9, 7), std(0x3b3d42));
      pole.position.set(5.45, 0.95, 3.9);
      deck.add(pole);
      var signTex = texture(256, 320, function (ctx, w, h) {
        ctx.fillStyle = '#1d3c52'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#f8f1e4'; ctx.lineWidth = 5; ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.fillStyle = '#f8f1e4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 150px Arial, sans-serif'; ctx.fillText('P', w / 2, 138);
        ctx.font = '500 30px "IBM Plex Mono", monospace'; ctx.fillText('PARKING 06', w / 2, 246);
      });
      signTex.generateMipmaps = false;
      var sign = new T.Mesh(new T.PlaneGeometry(0.85, 1.06), new T.MeshBasicMaterial({ map: signTex, toneMapped: false }));
      sign.position.set(5.45, 1.5, 3.92);
      deck.add(sign);

      // a couple of planters at the back corners
      var plant1 = makePlant(0.52, 0x5f8768);
      plant1.position.set(-4.65, 0.02, 3.95);
      deck.add(plant1);
      var plant2 = makePlant(0.42, 0xd7a0aa);
      plant2.position.set(-3.75, 0.02, 3.95);
      deck.add(plant2);
    }

    // ------------------------------------------------------------------
    // Car
    // ------------------------------------------------------------------
    function buildCar() {
      car = new T.Group();
      scene.add(car);

      var red = new T.MeshStandardMaterial({ color: COL.red, roughness: 0.5, metalness: 0.15 });
      var redDark = new T.MeshStandardMaterial({ color: COL.redDeep, roughness: 0.55, metalness: 0.1 });
      var black = new T.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.8 });
      var glass = new T.MeshStandardMaterial({ color: 0x18262f, roughness: 0.2, metalness: 0.25 });
      var chrome = new T.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.35, metalness: 0.6 });
      var cream = new T.MeshStandardMaterial({ color: 0xf3e8d4, roughness: 0.8 });

      // wheels
      var tireGeo = new T.CylinderGeometry(0.43, 0.43, 0.3, 16);
      tireGeo.rotateZ(Math.PI / 2);
      var hubGeo = new T.CylinderGeometry(0.2, 0.2, 0.32, 12);
      hubGeo.rotateZ(Math.PI / 2);
      [[-1.04, 1.28], [1.04, 1.28], [-1.04, -1.32], [1.04, -1.32]].forEach(function (w) {
        var wg = new T.Group();
        wg.position.set(w[0], 0.43, w[1]);
        var tire = new T.Mesh(tireGeo, black);
        tire.castShadow = true;
        wg.add(tire);
        var hub = new T.Mesh(hubGeo, new T.MeshStandardMaterial({ color: 0x4fb6b2, roughness: 0.45, metalness: 0.3 }));
        wg.add(hub);
        car.add(wg);
        carWheels.push(wg);
      });

      // chassis
      var lower = new T.Mesh(new T.BoxGeometry(2.16, 0.55, 4.05), redDark);
      lower.position.set(0, 0.72, 0);
      lower.castShadow = true;
      car.add(lower);
      var body = new T.Mesh(new T.BoxGeometry(2.1, 0.7, 3.95), red);
      body.position.set(0, 1.1, 0);
      body.castShadow = true;
      car.add(body);
      // hood
      var hood = new T.Mesh(new T.BoxGeometry(2.02, 0.14, 1.05), red);
      hood.position.set(0, 1.47, 1.32);
      car.add(hood);
      // cabin
      var cabin = new T.Mesh(new T.BoxGeometry(1.9, 0.82, 2.05), red);
      cabin.position.set(0, 1.72, -0.18);
      cabin.castShadow = true;
      car.add(cabin);
      // roof
      var roof = new T.Mesh(new T.BoxGeometry(1.88, 0.1, 2.05), cream);
      roof.position.set(0, 2.15, -0.18);
      roof.castShadow = true;
      car.add(roof);
      // windows
      var sideGeo = new T.BoxGeometry(0.025, 0.56, 1.7);
      [-0.96, 0.96].forEach(function (x) {
        var win = new T.Mesh(sideGeo, glass);
        win.position.set(x, 1.75, -0.2);
        car.add(win);
      });
      var windshield = new T.Mesh(new T.BoxGeometry(1.76, 0.58, 0.03), glass);
      windshield.position.set(0, 1.74, 0.87);
      windshield.rotation.x = -0.1;
      car.add(windshield);
      var rear = windshield.clone();
      rear.position.z = -1.23;
      rear.rotation.x = 0.1;
      car.add(rear);
      // roof rack
      [-0.62, 0.62].forEach(function (x) {
        var bar = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 2.1), black);
        bar.position.set(x, 2.24, -0.18);
        car.add(bar);
      });
      [-0.8, 0.8].forEach(function (z) {
        var bar = new T.Mesh(new T.BoxGeometry(1.32, 0.06, 0.06), black);
        bar.position.set(0, 2.24, z - 0.18);
        car.add(bar);
      });
      // bumpers
      var bumper = new T.Mesh(new T.BoxGeometry(2.2, 0.24, 0.24), black);
      bumper.position.set(0, 0.82, 2.0);
      car.add(bumper);
      var rearBumper = bumper.clone(); rearBumper.position.z = -2.0; car.add(rearBumper);
      // headlights
      var lightMat = new T.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffdf9e, emissiveIntensity: 0.25 });
      [-0.68, 0.68].forEach(function (x) {
        var l = new T.Mesh(new T.BoxGeometry(0.32, 0.19, 0.05), lightMat);
        l.position.set(x, 1.16, 1.99);
        car.add(l);
      });
      // grille
      var grille = new T.Mesh(new T.BoxGeometry(0.9, 0.22, 0.06), black);
      grille.position.set(0, 1.02, 2.0);
      car.add(grille);
      // taillights
      var tailMat = new T.MeshStandardMaterial({ color: 0x9a1f2a, emissive: 0xff4c5e, emissiveIntensity: 0.3 });
      [-0.75, 0.75].forEach(function (x) {
        var l = new T.Mesh(new T.BoxGeometry(0.18, 0.4, 0.05), tailMat);
        l.position.set(x, 1.18, -2.0);
        car.add(l);
      });
      // spare tire
      var spare = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.22, 16), black);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 1.3, -2.06);
      car.add(spare);
      var spareHub = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.24, 12), new T.MeshStandardMaterial({ color: 0x4fb6b2 }));
      spareHub.rotation.x = Math.PI / 2;
      spareHub.position.copy(spare.position);
      car.add(spareHub);
      // mirrors
      [-1, 1].forEach(function (s) {
        var arm = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.24), black);
        arm.position.set(s * 1.05, 1.55, 0.65);
        car.add(arm);
        var mirror = new T.Mesh(new T.BoxGeometry(0.2, 0.16, 0.1), black);
        mirror.position.set(s * 1.16, 1.55, 0.68);
        car.add(mirror);
      });
      // headlight cones
      var coneMat = new T.MeshBasicMaterial({ color: 0xffe1a8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      [-0.68, 0.68].forEach(function (x) {
        var cone = new T.Mesh(new T.ConeGeometry(0.7, 4.2, 12, 1, true), coneMat);
        cone.rotation.x = Math.PI / 2;
        cone.position.set(x, 0.95, 4.0);
        car.add(cone);
      });
      car.userData.coneMat = coneMat;

      // blob shadow
      var shadowTex = texture(128, 128, function (ctx, w, h) {
        var g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(20,24,30,.5)');
        g.addColorStop(0.55, 'rgba(20,24,30,.22)');
        g.addColorStop(1, 'rgba(20,24,30,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      });
      var blob = new T.Mesh(new T.PlaneGeometry(3.5, 5.2), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.03;
      var shadowPivot = new T.Group();
      scene.add(shadowPivot);
      shadowPivot.add(blob);
      car.userData.shadowPivot = shadowPivot;

      car.scale.setScalar(1.35);
      car.add(carLight);
      carFill = new T.PointLight(0xffc08a, 0, 9, 2);
      carFill.position.set(0, 2.6, 0);
      car.add(carFill);
      placeCar(carT);
    }

    function placeCar(t, lane, dir) {
      lane = lane == null ? carLane : lane;
      dir = dir == null ? carDir : dir;
      var p = lanePoint(t, lane);
      var eps = 0.0025;
      var a = pathPoint(Math.max(0, t - eps));
      var b = pathPoint(Math.min(1, t + eps));
      var ahead = b.sub(a);
      if (dir < 0) ahead.negate();
      if (ahead.lengthSq() < 1e-6) ahead.copy(tangentAt(t)).multiplyScalar(dir);
      ahead.normalize();
      car.position.copy(p);
      car.position.y += 0.04;
      car.lookAt(p.clone().add(ahead));
      // Keep the contact shadow flat on the road; the car itself pitches with
      // the 16% spiral grade.
      if (car.userData.shadowPivot) {
        var pivot = car.userData.shadowPivot;
        pivot.position.set(p.x, p.y, p.z);
        pivot.rotation.y = Math.atan2(ahead.x, ahead.z);
      }
    }

    function entryCurvePoint(u) {
      var p3 = pathPoint(STOP_T[0]);
      var p0 = new T.Vector3(0, Y0, ENTRY_Z0);
      var p1 = new T.Vector3(0, Y0, 16.6);
      var p2 = new T.Vector3(3.4, Y0 + 0.1, 12.8);
      var v = 1 - u;
      return new T.Vector3(
        v * v * v * p0.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * p3.x,
        v * v * v * p0.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * p3.y,
        v * v * v * p0.z + 3 * v * v * u * p1.z + 3 * v * u * u * p2.z + u * u * u * p3.z
      );
    }

    function entryCurveTangent(u) {
      var p3 = pathPoint(STOP_T[0]);
      var p0 = new T.Vector3(0, Y0, ENTRY_Z0);
      var p1 = new T.Vector3(0, Y0, 16.6);
      var p2 = new T.Vector3(3.4, Y0 + 0.1, 12.8);
      var v = 1 - u;
      return new T.Vector3(
        3 * v * v * (p1.x - p0.x) + 6 * v * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x),
        3 * v * v * (p1.y - p0.y) + 6 * v * u * (p2.y - p1.y) + 3 * u * u * (p3.y - p2.y),
        3 * v * v * (p1.z - p0.z) + 6 * v * u * (p2.z - p1.z) + 3 * u * u * (p3.z - p2.z)
      ).normalize();
    }

    function setEntryPose(u, reverse) {
      if (!car) return;
      var p = entryCurvePoint(u);
      var f = entryCurveTangent(u);
      if (reverse) f.negate();
      car.position.copy(p);
      car.position.y += 0.04;
      car.lookAt(p.clone().add(f));
      if (car.userData.shadowPivot) {
        car.userData.shadowPivot.position.set(p.x, p.y, p.z);
        car.userData.shadowPivot.rotation.y = Math.atan2(f.x, f.z);
      }
    }

    function entryPreview() {
      if (!car || travel || entryDrive) return;
      carT = STOP_T[0];
      carLane = 0;
      carDir = 1;
      carSpeed = 0;
      setEntryPose(0);
      mode = 'overview';
    }

    function resetToIntro() {
      travel = null;
      entryDrive = null;
      uTurn = null;
      pivot = null;
      exitDrive = null;
      carT = STOP_T[0];
      carLane = 0;
      carDir = 1;
      stopIndex = 0;
      carSpeed = 0;
      mode = 'overview';
      camSnap = false;
      entryPreview();
    }

    function exitToIntro() {
      if (!car) return Promise.resolve();
      travel = null;
      entryDrive = null;
      uTurn = null;
      pivot = null;
      carT = STOP_T[0];
      carLane = 0;
      carDir = 1;
      setEntryPose(1, false);
      mode = 'exit';
      exitDrive = {
        start: performance.now(),
        dur: prefersReduced ? 1100 : 3500,
        turnFrac: prefersReduced ? 0.2 : 0.15,
        progress: 0
      };
      exitDrive.promise = new Promise(function (resolve) {
        exitDrive.resolve = resolve;
      });
      return exitDrive.promise;
    }

    function enter() {
      if (entryDrive) return entryDrive.promise;
      if (!car) return Promise.resolve(0);
      travel = null;
      uTurn = null;
      pivot = null;
      exitDrive = null;
      stopIndex = 0;
      carT = STOP_T[0];
      carLane = 0;
      carDir = 1;
      carSpeed = 0;
      setEntryPose(0);
      mode = 'entry';
      // fixed three-quarter view from outside the gate: watch the car drive in,
      // rather than following its rear.
      if (mobile) {
        camPos.set(12.0, Y0 + 9.0, 42.0);
        lookAtNow.set(0, Y0 + 2.0, 14.0);
      } else {
        camPos.set(11.5, Y0 + 6.5, 30.5);
        lookAtNow.set(0, Y0 + 2.0, 16.0);
      }
      camera.position.copy(camPos);
      camera.lookAt(lookAtNow);
      entryDrive = {
        start: performance.now(),
        dur: prefersReduced ? 900 : 3800,
        progress: 0
      };
      entryDrive.promise = new Promise(function (resolve) {
        entryDrive.resolve = resolve;
      });
      return entryDrive.promise;
    }

    // ------------------------------------------------------------------
    // Markers / hover
    // ------------------------------------------------------------------
    function buildMarkers() {
      hoverRing = new T.Mesh(
        new T.RingGeometry(0.46, 0.56, 32),
        new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })
      );
      hoverRing.visible = false;
      scene.add(hoverRing);
    }

    // ------------------------------------------------------------------
    // Environment (clouds, islands, balloons)
    // ------------------------------------------------------------------
    function buildEnvironment() {
      // clouds
      var cloudMat = flat(0xf7f2e8, { roughness: 1 });
      register(cloudMat, 0xf7f2e8, 0x2a3448);
      var cloudMat2 = flat(0xf0d9d7, { roughness: 1 });
      register(cloudMat2, 0xf0d9d7, 0x3a2f42);
      for (var i = 0; i < 7; i++) {
        var g = new T.Group();
        var n = 3 + (i % 3);
        for (var j = 0; j < n; j++) {
          var s = 1.6 + Math.random() * 1.8;
          var m = new T.Mesh(new T.IcosahedronGeometry(s, 0), i % 3 === 0 ? cloudMat2 : cloudMat);
          m.position.set(j * 1.5 - n * 0.75, Math.random() * 0.7, Math.random() * 0.8 - 0.4);
          m.scale.y = 0.7;
          g.add(m);
        }
        var a = (i / 7) * Math.PI * 2 + 0.4;
        var rr = 58 + Math.random() * 38;
        // Keep the cover's upper-left above the name clear: clouds that would
        // pass in front of it are pushed out of the camera's left field.
        if (a > 1.15 && a < 3.35) rr += 70;
        g.position.set(Math.cos(a) * rr, 14 + Math.random() * 24, Math.sin(a) * rr);
        g.rotation.y = Math.random() * Math.PI;
        scene.add(g);
        clouds.push({ g: g, y: g.position.y, speed: 0.04 + Math.random() * 0.04, phase: Math.random() * 6 });
      }

      // floating islands
      for (var k = 0; k < 6; k++) {
        var island = new T.Group();
        var r = 2.2 + Math.random() * 2.4;
        var grass = new T.Mesh(new T.CylinderGeometry(r, r * 0.94, 0.6, 7), flat(0x7fa183));
        grass.position.y = 0;
        island.add(grass);
        var rock = new T.Mesh(new T.ConeGeometry(r * 0.92, 2.2 + Math.random() * 2.4, 7), flat(0xcdbca4));
        rock.position.y = -r * 0.9;
        rock.rotation.x = Math.PI;
        island.add(rock);
        // trees
        var nt = 1 + (k % 2);
        for (var q = 0; q < nt; q++) {
          var trunk = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 1.1, 5), flat(0x7a5b42));
          trunk.position.set((q - 0.5) * 0.9, 0.7, (q % 2) * 0.4);
          island.add(trunk);
          var leaf = new T.Mesh(new T.IcosahedronGeometry(0.75, 0), flat(k % 2 ? 0x6f9d7c : 0xd7a0aa));
          leaf.position.set(trunk.position.x, 1.55, trunk.position.z);
          leaf.castShadow = true;
          island.add(leaf);
        }
        var a2 = (k / 6) * Math.PI * 2 + 0.9;
        var rr2 = 88 + Math.random() * 40;
        // Same guard for the floating islands on the cover's left side.
        if (a2 > 1.3 && a2 < 3.3) rr2 += 50;
        island.position.set(Math.cos(a2) * rr2, 12 + Math.random() * 26, Math.sin(a2) * rr2);
        island.scale.setScalar(0.55 + Math.random() * 0.35);
        scene.add(island);
        islandBits.push({ g: island, y: island.position.y, phase: Math.random() * 6 });
      }

      // a few closer pastel islands fill the empty sky at the sides
      [[2.62, 32, 9.5, 0.62], [5.55, 36, 15, 0.55], [4.15, 40, 7.5, 0.48]].forEach(function (spot, idx) {
        var g2 = new T.Group();
        var rr = 1.7 + idx * 0.4;
        var grass = new T.Mesh(new T.CylinderGeometry(rr, rr * 0.94, 0.55, 7), flat(0x7fa183));
        g2.add(grass);
        var rock = new T.Mesh(new T.ConeGeometry(rr * 0.92, 2.4, 7), flat(0xcdbca4));
        rock.position.y = -rr * 0.85;
        rock.rotation.x = Math.PI;
        g2.add(rock);
        var trunk = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 1.0, 5), flat(0x7a5b42));
        trunk.position.y = 0.65; g2.add(trunk);
        var leaf = new T.Mesh(new T.IcosahedronGeometry(0.68, 0), flat(idx === 1 ? 0xd7a0aa : 0x6f9d7c));
        leaf.position.y = 1.45; g2.add(leaf);
        g2.position.set(Math.cos(spot[0]) * spot[1], spot[2], Math.sin(spot[0]) * spot[1]);
        g2.scale.setScalar(spot[3]);
        scene.add(g2);
        islandBits.push({ g: g2, y: g2.position.y, phase: idx * 2 });
      });

      // hot-air balloons
      var balloonColors = [0xe98fa6, 0xe8c27a, 0x8fb8d0, 0xb99ac4];
      for (var b = 0; b < 7; b++) {
        var bg = new T.Group();
        var col = balloonColors[b % balloonColors.length];
        var env = new T.Mesh(new T.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 1.75), flat(col));
        env.scale.y = 1.25;
        bg.add(env);
        var ring = new T.Mesh(new T.TorusGeometry(0.42, 0.05, 6, 16), flat(0x8a7058));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -1.65;
        bg.add(ring);
        var basket = new T.Mesh(new T.BoxGeometry(0.55, 0.5, 0.55), flat(0xa77a4e));
        basket.position.y = -2.35;
        bg.add(basket);
        for (var r2 = 0; r2 < 3; r2++) {
          var ang = r2 / 3 * Math.PI * 2;
          var lineGeo = new T.BufferGeometry().setFromPoints([
            new T.Vector3(Math.cos(ang) * 0.4, -1.6, Math.sin(ang) * 0.4),
            new T.Vector3(Math.cos(ang) * 0.22, -2.1, Math.sin(ang) * 0.22)
          ]);
          bg.add(new T.Line(lineGeo, new T.LineBasicMaterial({ color: 0x6b5a48, transparent: true, opacity: 0.6 })));
        }
        var near = b >= 5;
        var aa = near ? (b === 5 ? 2.35 : 5.35) : (b / 5) * Math.PI * 2 + 2.1;
        var br = near ? 56 : 78 + b * 6;
        bg.position.set(Math.cos(aa) * br, near ? 20 : 24 + Math.random() * 18, Math.sin(aa) * br);
        bg.scale.setScalar(near ? 0.85 : 0.75 + Math.random() * 0.4);
        scene.add(bg);
        balloons.push({ g: bg, y: bg.position.y, phase: Math.random() * 6 });
      }

      // birds
      var birdMat = new T.LineBasicMaterial({ color: 0x5b6672, transparent: true, opacity: 0.45 });
      for (var bird = 0; bird < 7; bird++) {
        var pts = [
          new T.Vector3(-0.6, 0, 0),
          new T.Vector3(0, 0.15, 0),
          new T.Vector3(0.6, 0, 0)
        ];
        var birdGeo = new T.BufferGeometry().setFromPoints(pts);
        var line = new T.Line(birdGeo, birdMat);
        var ba = Math.random() * Math.PI * 2;
        var br = 24 + Math.random() * 30;
        line.position.set(Math.cos(ba) * br, 18 + Math.random() * 16, Math.sin(ba) * br);
        line.rotation.y = ba;
        scene.add(line);
        islandBits.push({ g: line, y: line.position.y, phase: Math.random() * 6, bird: true });
      }
    }

    // ------------------------------------------------------------------
    // Theme
    // ------------------------------------------------------------------
    function applyTheme(k) {
      for (var i = 0; i < themed.length; i++) {
        var r = themed[i];
        r.m.color.copy(r.day).lerp(r.night, k);
        if (r.eDay) {
          r.m.emissive.copy(r.eDay).lerp(r.eNight, k);
          r.m.emissiveIntensity = lerp(r.iDay, r.iNight, k);
        }
        if (r.oDay != null) r.m.opacity = lerp(r.oDay, r.oNight, k);
      }
      skyUniforms.topColor.value.copy(new T.Color(0xb3d3e2)).lerp(new T.Color(0x050b17), k);
      skyUniforms.bottomColor.value.copy(new T.Color(0xedf2f0)).lerp(new T.Color(0x19253b), k);
      scene.fog.color.copy(new T.Color(COL.fogDay)).lerp(new T.Color(COL.fogNight), k);
      scene.fog.density = lerp(0.0026, 0.0055, k);
      sunLight.intensity = lerp(3.5, 0.45, k);
      sunLight.color.copy(new T.Color(0xfff0d2)).lerp(new T.Color(0x9fb8ff), k);
      hemi.intensity = lerp(0.42, 0.26, k);
      hemi.color.copy(new T.Color(0xfff7e8)).lerp(new T.Color(0x8ea6d9), k);
      hemi.groundColor.copy(new T.Color(0xcab99e)).lerp(new T.Color(0x1a2133), k);
      fillLight.intensity = lerp(0.12, 0.09, k);
      renderer.toneMappingExposure = lerp(0.98, 1.12, k);
      sunSprite.material.opacity = lerp(0.14, 0, k);
      moonSprite.material.opacity = k;
      stars.material.opacity = k * 0.95;
      lampGlow.material.opacity = k;
      neonGlow.material.opacity = k;
      neonMats.forEach(function (n) { n.m.opacity = k * n.o; });
      signGlows.forEach(function (s) { s.material.opacity = k * 0.42; });
      if (car) {
        carLight.intensity = k * 10;
        if (carFill) carFill.intensity = k * 4.5;
        car.userData.coneMat.opacity = k * 0.13;
        car.userData.coneMat.visible = k > 0.02;
      }
      shopGroups.forEach(function (g) {
        if (g.userData.light) g.userData.light.intensity = k * 3.2;
      });
      themeMix = k;
    }

    // ------------------------------------------------------------------
    // Camera / animation
    // ------------------------------------------------------------------
    function updateCamera(dt) {
      var targetPos = new T.Vector3();
      var targetLook = new T.Vector3();

      if (mode === 'overview') {
        var auto = prefersReduced ? 0 : Math.sin(time * 0.08) * 0.045;
        var ang = introOrbit + orbit.yaw + auto;
        // Backed off from the old 108 / 112 so the island underside, the
        // WELCOME gate and the approach bridge all sit inside a 32px margin.
        var dist = mobile ? 122 : 119;
        targetPos.set(Math.cos(ang) * dist, (mobile ? 33 : 30) + orbit.pitch, Math.sin(ang) * dist);
        targetLook.set(mobile ? 0 : -3, mobile ? 30 : 27, 0);
      } else if (mode === 'entry') {
        if (mobile) {
          targetPos.set(12.0, Y0 + 9.0, 42.0);
          targetLook.set(0, Y0 + 2.0, 14.0);
        } else {
          targetPos.set(11.5, Y0 + 6.5, 30.5);
          targetLook.set(0, Y0 + 2.0, 16.0);
        }
      } else if (mode === 'exit') {
        if (mobile) {
          targetPos.set(13.0, Y0 + 8.5, 30.0);
          targetLook.set(2.0, Y0 + 2.0, 14.0);
        } else {
          targetPos.set(15.5, Y0 + 7.0, 26.0);
          targetLook.set(2.0, Y0 + 2.2, 13.5);
        }
      } else if (mode === 'uturn') {
        if (mobile) {
          targetPos.set(13.0, Y1 + 10.0, 34.0);
          targetLook.set(0, Y1 + 1.6, 14.5);
        } else {
          targetPos.set(12.0, Y1 + 9.0, 30.0);
          targetLook.set(0, Y1 + 1.6, 14.5);
        }
      } else if (mode === 'follow') {
        // Rear chase along the car's heading: the car stays centred, while the
        // camera remains radially outside the tower (no chord through it).
        var p = lanePoint(carT, carLane);
        var tan = tangentAt(carT).clone().multiplyScalar(carDir);
        targetPos.copy(p).addScaledVector(tan, mobile ? -14.0 : -18.0);
        targetPos.y = p.y + (mobile ? 4.6 : 5.4);
        targetLook.copy(p).addScaledVector(tan, mobile ? 1.8 : 2.6);
        targetLook.y = p.y + (mobile ? 1.2 : 1.6);
      } else {
        var fp = pathPoint(carT);
        var ftan = tangentAt(carT);
        var fout = outwardAt(carT);
        var shop = fout.clone().multiplyScalar(9.4);
        shop.y = fp.y + 2.0;
        if (stopIndex === 0) {
          targetPos.copy(fout).multiplyScalar(mobile ? 44 : 38);
          targetPos.y = fp.y + (mobile ? 20 : 15);
          targetPos.addScaledVector(ftan, mobile ? 3 : 7);
          targetLook.copy(fp).addScaledVector(ftan, 1.6);
          targetLook.y = fp.y + (mobile ? 8 : 7);
        } else if (mobile) {
          targetPos.copy(fout).multiplyScalar(32);
          targetPos.y = fp.y + 14;
          targetPos.addScaledVector(ftan, 10);
          targetLook.copy(shop).addScaledVector(ftan, 4.2);
          targetLook.y = fp.y - 3.0;
        } else {
          // 31 instead of 30 keeps the car at ~25.9% of a 1600px frame (the
          // brief caps it at 26%); the rest of the focus pose is unchanged.
          targetPos.copy(fout).multiplyScalar(31);
          targetPos.y = fp.y + 5.5;
          targetPos.addScaledVector(ftan, 14);
          targetLook.copy(shop).addScaledVector(ftan, 3.5);
          targetLook.y = fp.y + 2.2;
        }
        // gentle breathing
        if (!prefersReduced) {
          targetPos.y += Math.sin(time * 0.55) * 0.08;
          targetLook.y += Math.sin(time * 0.4 + 1.0) * 0.03;
        }
      }

      var k = 2.6;
      if (camSnap) {
        // Same frame as the mode switch: land on the focus pose before this
        // frame is rendered, so the card opens over an already-settled shot.
        camPos.copy(targetPos);
        lookAtNow.copy(targetLook);
        camSnap = false;
      } else if (mode === 'follow' || mode === 'entry' || mode === 'exit' || mode === 'uturn') {
        // Rigid lock: the car stays exactly at the rear-centre of the frame.
        camPos.copy(targetPos);
        lookAtNow.copy(targetLook);
      } else {
        camPos.x = damp(camPos.x, targetPos.x, k, dt);
        camPos.y = damp(camPos.y, targetPos.y, k, dt);
        camPos.z = damp(camPos.z, targetPos.z, k, dt);
        lookAtNow.x = damp(lookAtNow.x, targetLook.x, k, dt);
        lookAtNow.y = damp(lookAtNow.y, targetLook.y, k, dt);
        lookAtNow.z = damp(lookAtNow.z, targetLook.z, k, dt);
      }
      camera.position.copy(camPos);
      camera.lookAt(lookAtNow);
    }

    function updateCar(dt) {
      if (entryDrive) {
        var eNow = performance.now();
        var ef = clamp((eNow - entryDrive.start) / entryDrive.dur, 0, 1);
        var ee = easeInOutCubic(ef);
        var prevP = car.position.clone();
        setEntryPose(ee);
        carSpeed = car.position.distanceTo(prevP) / Math.max(dt, 0.0001);
        entryDrive.progress = ef;
        var eSpin = carSpeed * dt * 2.2;
        carWheels.forEach(function (w) { w.rotation.x += eSpin; });
        if (ef >= 1) {
          var ecb = entryDrive.resolve;
          entryDrive = null;
          carT = STOP_T[0];
          carLane = 0;
          carDir = 1;
          placeCar(carT, 0, 1);
          carSpeed = 0;
          mode = 'focus';
          camSnap = true;
          stopIndex = 0;
          if (onArrive) onArrive(0);
          if (ecb) ecb(0);
        }
        return;
      }
      if (exitDrive) {
        var xNow = performance.now();
        var xf = clamp((xNow - exitDrive.start) / exitDrive.dur, 0, 1);
        var turnFrac = exitDrive.turnFrac;
        if (xf < turnFrac) {
          var tf = easeInOutCubic(xf / turnFrac);
          var turnPos = entryCurvePoint(1);
          var turnDir = entryCurveTangent(1);
          var turnAngle = Math.PI * tf;
          var cA = Math.cos(turnAngle), sA = Math.sin(turnAngle);
          var tx = turnDir.x * cA + turnDir.z * sA;
          var tz = -turnDir.x * sA + turnDir.z * cA;
          car.position.copy(turnPos);
          car.position.y += 0.04;
          car.lookAt(turnPos.clone().add(new T.Vector3(tx, 0, tz)));
          if (car.userData.shadowPivot) {
            car.userData.shadowPivot.position.set(turnPos.x, turnPos.y, turnPos.z);
            car.userData.shadowPivot.rotation.y = Math.atan2(tx, tz);
          }
          carSpeed = 0;
        } else {
          var driveF = (xf - turnFrac) / (1 - turnFrac);
          var xe = easeInOutCubic(driveF);
          var xp = car.position.clone();
          setEntryPose(1 - xe, true);
          carSpeed = car.position.distanceTo(xp) / Math.max(dt, 0.0001);
        }
        exitDrive.progress = xf;
        carWheels.forEach(function (w) { w.rotation.x += carSpeed * dt * 2.2; });
        if (xf >= 1) {
          var xcb = exitDrive.resolve;
          exitDrive = null;
          carSpeed = 0;
          mode = 'overview';
          if (xcb) xcb();
        }
        return;
      }
      if (pivot) {
        // Small in-place 180° turn when the requested floor is behind the
        // car. The camera stays on the focus view; the car slides from its
        // current lane to the lane of the new direction while it turns.
        var pNow = performance.now();
        var pf = clamp((pNow - pivot.start) / pivot.dur, 0, 1);
        var pe = easeInOutCubic(pf);
        var pa = pivot.fromAngle + Math.PI * pe;
        // Keep the car on the 16% spiral grade through the turn: pitch goes
        // from uphill to downhill instead of levelling in the middle.
        var ppitch = pivot.fromPitch * (1 - 2 * pe);
        var pl = lerp(pivot.fromLane, pivot.toLane, pf);
        var pp = lanePoint(pivot.carT, pl);
        var ph = new T.Vector3(
          Math.sin(pa) * Math.cos(ppitch),
          Math.sin(ppitch),
          Math.cos(pa) * Math.cos(ppitch)
        );
        car.position.copy(pp);
        car.position.y += 0.04;
        car.lookAt(car.position.clone().add(ph));
        if (car.userData.shadowPivot) {
          car.userData.shadowPivot.position.set(pp.x, pp.y, pp.z);
          car.userData.shadowPivot.rotation.y = Math.atan2(ph.x, ph.z);
        }
        carSpeed = 0;
        pivot.progress = pf;
        carWheels.forEach(function (w) { w.rotation.x += dt * 2.0; });
        if (pf >= 1) {
          var pv = pivot;
          pivot = null;
          carDir = pv.dir;
          carLane = pv.toLane;
          placeCar(carT, carLane, carDir);
          mode = 'focus';
          var pTravel = startTravel(pv.target, pv.opts, pv.previousStop);
          if (pv.resolve) pTravel.then(function () { pv.resolve(pv.target); });
        }
        return;
      }
      if (uTurn) {
        var uNow = performance.now();
        var uf = clamp((uNow - uTurn.start) / uTurn.dur, 0, 1);
        var ue = easeInOutCubic(uf);
        var theta = -Math.PI / 2 + ue * Math.PI;
        var rr = LANE / 2;
        var cx = 0, cz = 12.4 + rr;
        var ux = cx + Math.cos(theta) * rr;
        var uz = cz + Math.sin(theta) * rr;
        var heading = new T.Vector3(-Math.sin(theta), 0, Math.cos(theta));
        car.position.set(ux, Y1 + 0.04, uz);
        car.lookAt(new T.Vector3(ux + heading.x, Y1 + 0.04, uz + heading.z));
        if (car.userData.shadowPivot) {
          car.userData.shadowPivot.position.set(ux, Y1, uz);
          car.userData.shadowPivot.rotation.y = Math.atan2(heading.x, heading.z);
        }
        carSpeed = 5.5;
        uTurn.progress = uf;
        carWheels.forEach(function (w) { w.rotation.x += dt * 2.5; });
        if (uf >= 1) {
          var dest = uTurn.target;
          var opts2 = uTurn.opts;
          var prevStop = uTurn.previousStop;
          var ucb = uTurn.resolve;
          uTurn = null;
          carT = 1;
          carLane = LANE;
          carDir = -1;
          placeCar(carT, carLane, carDir);
          var travelPromise = startTravel(dest, opts2, prevStop);
          if (ucb) {
            travelPromise.then(function () { ucb(dest); });
          }
        }
        return;
      }
      if (travel) {
        var now = performance.now();
        var f = clamp((now - travel.start) / travel.dur, 0, 1);
        var e = easeInOutCubic(f);
        var prev = carT;
        carT = lerp(travel.from, travel.to, e);
        var baseLane = travel.to < travel.from ? LANE : 0;
        var laneFrom = travel.fromLane == null ? carLane : travel.fromLane;
        if (travel.to < travel.from) {
          carLane = lerp(laneFrom, baseLane, Math.min(1, f / 0.12));
          if (travel.toStop === 0 && f > 0.8) {
            carLane = lerp(LANE, 0, clamp((f - 0.8) / 0.2, 0, 1));
          }
        } else {
          carLane = lerp(laneFrom, 0, Math.min(1, f / 0.12));
        }
        carSpeed = Math.abs(carT - prev) / Math.max(dt, 0.0001);
        if (f >= 1) {
          carT = travel.to;
          carLane = travel.toLane == null ? carLane : travel.toLane;
          carSpeed = 0;
          var cb = travel.resolve;
          travel = null;
          mode = 'focus';
          camSnap = true;
          if (cb) cb();
        }
      } else {
        carSpeed = damp(carSpeed, 0, 4, dt);
      }
      placeCar(carT, carLane, carDir);
      var bob = prefersReduced ? 0 : Math.sin(time * 9) * 0.012 * (0.2 + Math.min(carSpeed * 2, 1));
      car.position.y += bob;
      var spin = carSpeed * dt * 3.2;
      carWheels.forEach(function (w) { w.rotation.x += spin; });
    }

    function updateMarkers(dt) {
      markers.forEach(function (m) {
        m.sprite.position.y = m.baseY + (prefersReduced ? 0 : Math.sin(time * 1.6 + m.index) * 0.08);
        var isHover = hovered === m.index;
        var targetScale = isHover ? 1.04 : 0.92;
        m.sprite.scale.x = damp(m.sprite.scale.x, targetScale, 6, dt);
        m.sprite.scale.y = m.sprite.scale.x;
        m.mat.opacity = isHover ? 1 : 0.82;
      });
      if (hovered > 0) {
        var g = shopGroups[hovered - 1];
        var world = new T.Vector3(0, 1.9, 3.2);
        g.localToWorld(world);
        hoverRing.position.copy(world);
        hoverRing.lookAt(camera.position);
        hoverRing.visible = true;
        hoverRing.material.opacity = damp(hoverRing.material.opacity, 0.9, 8, dt);
      } else {
        hoverRing.visible = false;
      }
    }

    function animate() {
      if (disposed) return;
      var dt = Math.min(clock.getDelta(), 0.05);
      time += dt;

      if (themeMix !== themeTarget) {
        themeMix = damp(themeMix, themeTarget, 4.0, dt);
        if (Math.abs(themeMix - themeTarget) < 0.002) themeMix = themeTarget;
        applyTheme(themeMix);
      }

      updateCar(dt);
      updateCamera(dt);
      updateMarkers(dt);
      if (onDrive) onDrive(getDriveState());

      clouds.forEach(function (c) {
        c.g.position.y = c.y + Math.sin(time * 0.25 + c.phase) * 0.35;
        c.g.rotation.y += dt * 0.008;
      });
      balloons.forEach(function (b) {
        b.g.position.y = b.y + Math.sin(time * 0.45 + b.phase) * 0.5;
        b.g.rotation.z = Math.sin(time * 0.3 + b.phase) * 0.03;
      });
      islandBits.forEach(function (i) {
        if (i.bird) {
          i.g.position.y = i.y + Math.sin(time * 0.7 + i.phase) * 0.6;
        } else {
          i.g.position.y = i.y + Math.sin(time * 0.3 + i.phase) * 0.4;
        }
      });
      if (markers.length) {
        markers.forEach(function (m) { m.sprite.rotation.z = 0; });
      }

      renderer.render(scene, camera);
    }

    // ------------------------------------------------------------------
    // Interaction
    // ------------------------------------------------------------------
    function setPointer(e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function pick() {
      raycaster.setFromCamera(pointer, camera);
      var hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length) return hits[0].object.userData.stop;
      return -1;
    }

    function bindPointer() {
      canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        orbit.dragging = true;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        orbit.moved = 0;
        canvas.setPointerCapture(e.pointerId);
        canvas.classList.add('is-dragging');
      });
      canvas.addEventListener('pointermove', function (e) {
        setPointer(e);
        if (orbit.dragging) {
          var dx = e.clientX - orbit.lastX;
          var dy = e.clientY - orbit.lastY;
          orbit.moved += Math.abs(dx) + Math.abs(dy);
          if (mode === 'overview') {
            orbit.yaw -= dx * 0.004;
            orbit.pitch = clamp(orbit.pitch + dy * 0.18, -6, 14);
          } else {
            orbit.yaw -= dx * 0.0015;
          }
          orbit.lastX = e.clientX;
          orbit.lastY = e.clientY;
          return;
        }
        var hit = pick();
        if (hit !== hovered) {
          hovered = hit;
          canvas.classList.toggle('is-pointing', hit > 0);
          if (onHover) onHover(hit);
        }
      });
      canvas.addEventListener('pointerup', function (e) {
        orbit.dragging = false;
        canvas.classList.remove('is-dragging');
        if (orbit.moved < 6) {
          var hit = pick();
          if (hit > 0 && onSelect) onSelect(hit);
        }
        if (e.pointerId != null && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointerleave', function () {
        if (!orbit.dragging) {
          hovered = -1;
          canvas.classList.remove('is-pointing');
          if (onHover) onHover(-1);
        }
      });
      // touch swipe for next / previous
      var touchStart = null;
      canvas.addEventListener('touchstart', function (e) {
        if (e.touches.length === 1) touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
      }, { passive: true });
      canvas.addEventListener('touchend', function (e) {
        if (!touchStart) return;
        var t = e.changedTouches[0];
        var dx = t.clientX - touchStart.x;
        var dy = t.clientY - touchStart.y;
        if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - touchStart.t < 650) {
          if (onSelect) onSelect(dx < 0 ? 999 : -999);
        }
        touchStart = null;
      }, { passive: true });
    }

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------
    function startTravel(i, opts, previousStop) {
      opts = opts || {};
      var targetT = STOP_T[i];
      var promise = new Promise(function (resolve) {
        if (Math.abs(targetT - carT) < 0.0005) {
          mode = 'focus';
          camSnap = true;
          applyTheme(themeTarget);
          resolve(i);
          return;
        }
        var descending = targetT < carT;
        var fromLane = carLane;
        carDir = descending ? -1 : 1;
        var toLane = descending ? LANE : 0;
        if (descending && i === 0) toLane = 0;
        carLane = fromLane;
        var dist = Math.abs(targetT - carT);
        // Six stops per lap: one floor is ~1.0s, the longest jump 2.4s. The
        // long cinematic move is reserved for the entry and the U-turn.
        var dur = opts.duration != null ? opts.duration : clamp(700 + dist * 1900, 700, 2400);
        if (prefersReduced) dur = Math.min(dur, 380);
        travel = {
          from: carT,
          to: targetT,
          fromLane: fromLane,
          toLane: toLane,
          fromStop: previousStop,
          toStop: i,
          start: performance.now(),
          dur: dur,
          resolve: function () {
            resolve(i);
            if (onArrive) onArrive(i);
          }
        };
        mode = 'follow';
      });
      return promise;
    }

    function goToStop(i, opts) {
      opts = opts || {};
      i = clamp(i, 0, STOP_T.length - 1);
      var previousStop = stopIndex;
      stopIndex = i;
      var targetT = STOP_T[i];
      if (travel) {
        var pending = travel.resolve;
        travel = null;
        if (pending) pending();
      }
      if (entryDrive) {
        var ep = entryDrive.resolve;
        entryDrive = null;
        if (ep) ep(0);
      }
      if (uTurn) {
        uTurn = null;
        mode = 'focus';
      }
      if (pivot) {
        // A newer request while pivoting: finish the turn instantly and let
        // the request below decide whether it needs another pivot or a travel.
        var pv0 = pivot;
        pivot = null;
        carDir = pv0.dir;
        carLane = pv0.toLane;
        placeCar(carT, carLane, carDir);
        if (pv0.resolve) pv0.resolve(pv0.target);
        mode = 'focus';
      }
      if (Math.abs(targetT - carT) < 0.0005) {
        mode = 'focus';
        camSnap = true;
        applyTheme(themeTarget);
        return Promise.resolve(i);
      }
      // Tower-top U-turn stays exclusive to 06 → 05, with the car actually
      // at 06 (a reverse request mid-climb must pivot in place instead).
      if (previousStop === STOP_T.length - 1 && i === previousStop - 1 && carDir > 0 &&
          carT > STOP_T[STOP_T.length - 1] - 0.0005) {
        return new Promise(function (resolve) {
          uTurn = {
            start: performance.now(),
            dur: prefersReduced ? 700 : 2400,
            progress: 0,
            target: i,
            opts: opts,
            previousStop: previousStop,
            resolve: resolve
          };
          mode = 'uturn';
          applyTheme(themeTarget);
        });
      }
      // Any other reversal: a short 180° pivot in place, then the normal
      // travel. Up lane is 0, down lane LANE.
      var targetDir = i > previousStop ? 1 : (i < previousStop ? -1 : 0);
      if (targetDir !== 0 && targetDir !== carDir) {
        return new Promise(function (resolve) {
          var tanP = tangentAt(carT);
          pivot = {
            start: performance.now(),
            dur: prefersReduced ? 250 : 700,
            progress: 0,
            target: i,
            opts: opts,
            previousStop: previousStop,
            fromLane: carLane,
            toLane: targetDir < 0 ? LANE : 0,
            fromAngle: Math.atan2(tanP.x * carDir, tanP.z * carDir),
            fromPitch: Math.asin(clamp(tanP.y * carDir, -1, 1)),
            dir: targetDir,
            carT: carT,
            resolve: resolve
          };
          // A reversal requested mid-drive cuts to the focus view first; at a
          // station the camera is already there and nothing happens.
          if (mode !== 'focus') camSnap = true;
          mode = 'focus';
        });
      }
      return startTravel(i, opts, previousStop);
    }

    function skipTravel() {
      if (exitDrive) {
        var exit = exitDrive;
        exitDrive = null;
        setEntryPose(0, true);
        carSpeed = 0;
        camSnap = false;
        mode = 'overview';
        if (exit.resolve) exit.resolve();
        return true;
      }
      if (uTurn) {
        var turn = uTurn;
        uTurn = null;
        carT = 1;
        carLane = LANE;
        carDir = -1;
        placeCar(carT, carLane, carDir);
        mode = 'focus';
        var uPromise = startTravel(turn.target, turn.opts, turn.previousStop);
        if (turn.resolve) uPromise.then(function () { turn.resolve(turn.target); });
        return true;
      }
      if (pivot) {
        var pv1 = pivot;
        pivot = null;
        carDir = pv1.dir;
        carLane = pv1.toLane;
        placeCar(carT, carLane, carDir);
        mode = 'focus';
        var pSkip = startTravel(pv1.target, pv1.opts, pv1.previousStop);
        if (pv1.resolve) pSkip.then(function () { pv1.resolve(pv1.target); });
        return true;
      }
      if (entryDrive) {
        var entry = entryDrive;
        entryDrive = null;
        carT = STOP_T[0];
        carLane = 0;
        carDir = 1;
        carSpeed = 0;
        placeCar(carT, 0, 1);
        mode = 'focus';
        camSnap = true;
        if (entry.resolve) entry.resolve(0);
        if (onArrive) onArrive(0);
        return true;
      }
      if (!travel) return false;
      var pending = travel;
      travel = null;
      carT = pending.to;
      carSpeed = 0;
      placeCar(carT, carLane, carDir);
      mode = 'focus';
      camSnap = true;
      if (pending.resolve) pending.resolve();
      return true;
    }

    function getTravelProgress() {
      if (!travel) return 1;
      return clamp((performance.now() - travel.start) / travel.dur, 0, 1);
    }

    function getDriveState() {
      var driving = !!entryDrive || !!travel || !!uTurn || !!pivot || !!exitDrive;
      var progress = 0;
      var fromStop = stopIndex;
      var toStop = stopIndex;
      var alt = pathPoint(carT).y;
      var speed = 0;
      if (exitDrive) {
        progress = exitDrive.progress;
        fromStop = 0;
        toStop = 0;
        alt = Y0;
        speed = clamp(carSpeed * 7.0, 0, 40);
      } else if (pivot) {
        progress = pivot.progress;
        fromStop = pivot.previousStop;
        toStop = pivot.target;
        alt = pathPoint(carT).y;
        speed = 12;
      } else if (uTurn) {
        progress = uTurn.progress;
        fromStop = STOP_T.length - 1;
        toStop = uTurn.target;
        alt = Y1;
        speed = 12;
      } else if (entryDrive) {
        progress = entryDrive.progress;
        fromStop = -1;
        toStop = 0;
        alt = Y0;
        speed = clamp(carSpeed * 7.0, 0, 40);
      } else if (travel) {
        var denom = travel.to - travel.from;
        progress = denom === 0 ? 1 : clamp((carT - travel.from) / denom, 0, 1);
        fromStop = travel.fromStop;
        toStop = travel.toStop;
        alt = pathPoint(carT).y;
        speed = clamp(carSpeed * 467 * 2.2, 0, 64);
      }
      return {
        driving: driving,
        entry: !!entryDrive,
        exit: !!exitDrive,
        turning: !!uTurn || !!pivot,
        progress: progress,
        speed: speed,
        fromStop: fromStop,
        toStop: toStop,
        alt: alt
      };
    }

    function goOverview() {
      if (travel || entryDrive || uTurn || pivot || exitDrive) return;
      camSnap = false;
      mode = 'overview';
    }

    function focusCurrent() {
      if (travel || entryDrive || uTurn || pivot || exitDrive) return;
      mode = 'focus';
      camSnap = true;
    }

    function setTheme(night) {
      isNight = !!night;
      themeTarget = night ? 1 : 0;
      applyTheme(themeMix);
    }

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      mobile = w <= 760;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = mobile ? 48 : 38;
      camera.updateProjectionMatrix();
    }

    function dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
          else o.material.dispose();
        }
      });
      renderer.dispose();
    }

    // init
    try {
      init();
    } catch (err) {
      console.error('3D init failed', err);
      if (options.onError) options.onError(err);
      return null;
    }

    return {
      isReady: true,
      goToStop: goToStop,
      enter: enter,
      exitToIntro: exitToIntro,
      entryPreview: entryPreview,
      resetToIntro: resetToIntro,
      getDriveState: getDriveState,
      goOverview: goOverview,
      skipTravel: skipTravel,
      getTravelProgress: getTravelProgress,
      focusCurrent: focusCurrent,
      setTheme: setTheme,
      resize: resize,
      dispose: dispose,
      getStop: function () { return stopIndex; },
      getCarT: function () { return carT; },
      getMode: function () { return mode; },
      getCamera: function () { return { pos: camera.position.toArray(), look: lookAtNow.toArray(), fov: camera.fov }; },
      setHover: function (i) { hovered = i; },
      onHover: function (cb) { onHover = cb; },
      onSelect: function (cb) { onSelect = cb; },
      onArrive: function (cb) { onArrive = cb; },
      onDrive: function (cb) { onDrive = cb; },
      isTravelling: function () { return !!travel || !!entryDrive || !!uTurn || !!pivot || !!exitDrive; },
      debugSnap: function (i) {
        carT = STOP_T[Math.max(0, Math.min(STOP_T.length - 1, i))];
        stopIndex = i;
        carLane = 0;
        carDir = 1;
        placeCar(carT, 0, 1);
        mode = 'focus';
        for (var k = 0; k < 10; k++) updateCamera(1);
      },
      debugOverview: function () {
        mode = 'overview';
        for (var k = 0; k < 10; k++) updateCamera(1);
      },
      scene: function () { return scene; },
      camera: function () { return camera; },
      renderer: function () { return renderer; }
    };
  }

  window.createWorld = createWorld;
})();
