/* GS Enterprises 3D showroom: procedural scene (no external models or HDR files).
 * Stylised, not photorealistic: built from simple shapes with canvas-generated textures.
 * buildShowroom(THREE, opts) -> { scene, obstacles, hotspots, markers, room, spawn, intro, keyLight }
 * Business text is taken from the existing 2D site (index.html). Nothing is invented.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GSShowroom = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ROOM = { minX: -10, maxX: 10, minZ: -12, maxZ: 6 };
  var WALL_H = 4.2;
  var DOOR_HALF = 1.5, DOOR_H = 2.7;

  // Same wording as the service cards on index.html.
  var SERVICES = [
  {
    "id": "living",
    "name": "Luxury living room",
    "person": "Sandeep Yadav",
    "wall": "west",
    "z": 3.5,
    "text": "Feature walls, seating, layered lighting and custom furniture."
  },
  {
    "id": "bedroom",
    "name": "Master bedroom",
    "person": "Saurabh Yadav",
    "wall": "west",
    "z": 0,
    "text": "Headboard, bedside storage, fitted furniture and warm lighting."
  },
  {
    "id": "tv",
    "name": "Media lounge",
    "person": "Girja Devi",
    "wall": "west",
    "z": -3.5,
    "text": "Media cabinetry, cable planning and feature wall finishes."
  },
  {
    "id": "dining",
    "name": "Dining room",
    "person": "Santosh Yadav",
    "wall": "west",
    "z": -7,
    "text": "Dining furniture, coordinated finishes and crockery storage."
  },
  {
    "id": "guest",
    "name": "Guest bedroom",
    "person": "Soni Yadav",
    "wall": "west",
    "z": -10.5,
    "text": "Guest bedroom furniture, storage and comfortable lighting."
  },
  {
    "id": "kitchen",
    "name": "Modular kitchen",
    "person": "Siyaram Yadav",
    "wall": "east",
    "z": 3.5,
    "text": "Cabinetry, work zones, countertops and fitted storage."
  },
  {
    "id": "wardrobe",
    "name": "Walk-in wardrobe",
    "person": "Shanti Devi",
    "wall": "east",
    "z": 0,
    "text": "Full-height cabinetry, shelving and dressing storage."
  },
  {
    "id": "office",
    "name": "Study and office",
    "person": "Sanjeev Yadav",
    "wall": "east",
    "z": -3.5,
    "text": "Workstations, shelving and custom desk cabinetry."
  },
  {
    "id": "custom",
    "name": "Custom storage studio",
    "person": "Neelu Yadav",
    "wall": "east",
    "z": -7,
    "text": "Bespoke storage, cabinets and fitted furniture."
  },
  {
    "id": "family",
    "name": "Family lounge",
    "person": "Siyaram Yadav",
    "wall": "east",
    "z": -10.5,
    "text": "Family seating, wall panels and flexible storage."
  }
];
  var ROOM_NAMES = SERVICES.map(function(r){return {id:r.id,name:r.person};});

  // ---- Procedural textures (canvas) ----
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  function canvasTex(THREE, w, h, draw, repeat) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    draw(g, w, h);
    var t = new THREE.CanvasTexture(c);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.needsUpdate = true;
    return t;
  }

  function labelTexture(THREE, title, sub, bg, fg) {
    return canvasTex(THREE, 512, 192, function (g, w, h) {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(241,236,226,0.35)'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 46px Oswald, Impact, sans-serif'; g.fillText(title, w / 2, sub ? h * 0.42 : h / 2, w-34);
      if (sub) { g.font = '400 24px Inter, Arial, sans-serif'; g.fillText(sub, w / 2, h * 0.72); }
    });
  }

  function plasterTex(THREE) {
    return canvasTex(THREE, 256, 256, function (g, w, h) {
      g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, w, h);
      var r = rng(7);
      for (var i = 0; i < 7000; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,' + (r() * 0.07) + ')' : 'rgba(60,40,20,' + (r() * 0.05) + ')';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
    }, [3, 2]);
  }

  function woodTex(THREE) {
    return canvasTex(THREE, 512, 512, function (g, w, h) {
      var cols = ['#7a5536', '#8b6240', '#6e4a2e', '#855c3b'], r = rng(3);
      for (var y = 0; y < h; y += 64) {
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        g.fillRect(0, y, w, 64);
        for (var k = 0; k < 14; k++) {       // grain lines
          g.strokeStyle = 'rgba(30,15,5,' + (0.05 + r() * 0.08) + ')';
          g.lineWidth = 1 + r();
          g.beginPath(); g.moveTo(0, y + r() * 64);
          g.bezierCurveTo(w * 0.3, y + r() * 64, w * 0.6, y + r() * 64, w, y + r() * 64); g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 62, w, 2);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(256, 0, 2, h);
    }, [5, 4]);
  }

  // Fine continuous wood grain: locally generated material, not a room photograph.
  function timberTex(THREE, seed, base) {
    var tex=canvasTex(THREE,512,512,function(g,w,h){
      var rand=rng(seed), phase=rand()*6.28, img=g.createImageData(w,h), p=img.data;
      for(var y=0;y<h;y++)for(var x=0;x<w;x++){
        var u=x/w,v=y/h;
        var bend=Math.sin(u*6.8+phase)*.013+Math.sin(u*17+phase+v*5)*.004;
        var vein=Math.sin((v+bend)*260+Math.sin(u*4)*2);
        var broad=Math.sin((v+bend)*34+Math.sin(u*5)*1.5);
        var grain=(vein*.045+broad*.09+(rand()-.5)*.045);
        if(vein>.96)grain-=.09;
        var at=(y*w+x)*4;
        for(var c=0;c<3;c++)p[at+c]=Math.max(0,Math.min(255,base[c]*(1+grain)));
        p[at+3]=255;
      }g.putImageData(img,0,0);
    });
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    return tex;
  }

  function marbleTex(THREE) {
    return canvasTex(THREE, 512, 512, function (g, w, h) {
      g.fillStyle = '#ece8e0'; g.fillRect(0, 0, w, h);
      var r = rng(11);
      for (var v = 0; v < 14; v++) {
        g.strokeStyle = 'rgba(120,115,108,' + (0.15 + r() * 0.25) + ')';
        g.lineWidth = 1 + r() * 3;
        g.beginPath(); g.moveTo(r() * w, 0);
        g.bezierCurveTo(r() * w, h * 0.3, r() * w, h * 0.7, r() * w, h); g.stroke();
      }
    });
  }

  function fabricTex(THREE, base) {
    return canvasTex(THREE, 256, 256, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) {
        g.fillStyle = 'rgba(0,0,0,' + (y % 4 === 0 ? 0.05 : 0.0) + ')';
        g.fillRect(0, y, w, 1);
      }
      var r = rng(5);
      for (var i = 0; i < 2500; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.06) + ')'; g.fillRect(r() * w, r() * h, 1, 1); }
    }, [2, 2]);
  }

  function build(THREE, opts) {
    opts = opts || {};
    var shadows = opts.shadows !== false;
    var shadowSize = opts.shadowSize || 1024;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc9d1d8);
    scene.fog = new THREE.Fog(0xc9d1d8, 30, 70);

    var obstacles = [], hotspots = [], doors = {};
    var world = new THREE.Group();
    scene.add(world);

    var woodT = woodTex(THREE), marbleT = marbleTex(THREE), plasterT = plasterTex(THREE);
    var walnutT=timberTex(THREE,37,[117,76,48]), oakT=timberTex(THREE,71,[179,137,88]);
    var mats = {
      plaster: new THREE.MeshStandardMaterial({ map: plasterT, roughness: 0.95 }),
      ceiling: new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.95 }),
      floor: new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.5 }),
      walnut: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map:walnutT, bumpMap:walnutT, bumpScale:.018, roughness: 0.46, clearcoat: 0.42, clearcoatRoughness: 0.32 }),
      oak: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map:oakT, bumpMap:oakT, bumpScale:.012, roughness: 0.48, clearcoat: 0.3 }),
      lacquer: new THREE.MeshPhysicalMaterial({ color: 0xf2eee6, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
      ivory: new THREE.MeshStandardMaterial({ color: 0xe9e2d3, roughness: 0.9 }),
      fabric: new THREE.MeshStandardMaterial({ map: fabricTex(THREE, '#8f877b'), roughness: 1 }),
      fabricLight: new THREE.MeshStandardMaterial({ map: fabricTex(THREE, '#e4dccb'), roughness: 1 }),
      charcoal: new THREE.MeshPhysicalMaterial({ color: 0x2c2c32, roughness: 0.35, clearcoat: 0.4 }),
      marble: new THREE.MeshPhysicalMaterial({ map: marbleT, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.25, metalness: 1 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xbfd6e6, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
      tv: new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.12, clearcoat: 1 }),
      led: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 1.1 }),
      spot: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 1.4 }),
      green: new THREE.MeshStandardMaterial({ color: 0x1f6f3f, roughness: 0.6 }),
      exterior: new THREE.MeshStandardMaterial({ color: 0x4a4a44, roughness: 1 })
    };
    mats.floor.map.repeat.set(4, 3.5);
    var contactMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
    var contactGeo = new THREE.PlaneGeometry(1, 1);
    var spotGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14);
    var knobGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8);

    function add(mesh, parent, hot) {
      mesh.castShadow = shadows; mesh.receiveShadow = true;
      if (hot) { mesh.userData.hotspot = hot; hotspots.push(mesh); }
      (parent || world).add(mesh);
      return mesh;
    }
    var furnitureGeometryCache={};
    function furnitureGeometry(w,h,d,mat){
      var rounded=mat===mats.walnut||mat===mats.oak||mat===mats.fabric||mat===mats.fabricLight||mat===mats.lacquer||mat===mats.marble;
      var r=Math.min(rounded?.035:0,w*.16,h*.16,d*.16);
      if(r<.004)return new THREE.BoxGeometry(w,h,d);
      var key=[w,h,d,r].join(':');if(furnitureGeometryCache[key])return furnitureGeometryCache[key];
      var geo=new THREE.BoxGeometry(1,1,1,4,4,4), p=geo.attributes.position, n=geo.attributes.normal, dims=[w,h,d], inner=dims.map(function(v){return v/2-r;});
      function axis(v,i){var sign=v<0?-1:1;var a=Math.abs(v);return a>.4?sign*dims[i]/2:a>.1?sign*inner[i]:0;}
      for(var i=0;i<p.count;i++){
        var q=[axis(p.getX(i),0),axis(p.getY(i),1),axis(p.getZ(i),2)], k=q.map(function(v,j){return Math.max(-inner[j],Math.min(inner[j],v));});
        var v=new THREE.Vector3(q[0]-k[0],q[1]-k[1],q[2]-k[2]).normalize();
        p.setXYZ(i,k[0]+r*v.x,k[1]+r*v.y,k[2]+r*v.z);n.setXYZ(i,v.x,v.y,v.z);
      }p.needsUpdate=true;n.needsUpdate=true;geo.computeBoundingBox();return furnitureGeometryCache[key]=geo;
    }
    function box(w, h, d, x, y, z, mat, parent, hot) {
      var m = new THREE.Mesh(furnitureGeometry(w,h,d,mat), mat);
      m.position.set(x, y, z);
      return add(m, parent, hot);
    }
    function cyl(r, h, x, y, z, mat, parent, hot) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), mat);
      m.position.set(x, y, z);
      return add(m, parent, hot);
    }
    function contact(w, d, x, z, parent) {               // soft contact shadow under furniture
      var m = new THREE.Mesh(contactGeo, contactMat);
      m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1);
      m.position.set(x, 0.006, z); m.renderOrder = 1;
      (parent || world).add(m);
    }
    function obstacleFromBox(mesh) {
      var b = new THREE.Box3().setFromObject(mesh);
      obstacles.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
    }

    // ---- Exterior ----
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mats.exterior);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true;
    world.add(ground);

    // ---- Floor and ceiling ----
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), mats.floor);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -3); floor.receiveShadow = true;
    world.add(floor);
    var ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), mats.ceiling);
    ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, WALL_H, -3);
    world.add(ceiling);
    // Recessed ceiling spotlights (emissive discs, shared geometry)
    [-8, -4, 0, 4, 8].forEach(function (x) {
      [-10, -6, -2, 2].forEach(function (z) {
        var s = new THREE.Mesh(spotGeo, mats.spot);
        s.position.set(x, WALL_H - 0.012, z); world.add(s);
      });
    });
    // Perimeter LED cove strips (false ceiling edge)
    var cove = 0.5;
    box(20 - cove * 2, 0.04, 0.12, 0, WALL_H - 0.2, -11.7 + 0.0, mats.led);
    box(20 - cove * 2, 0.04, 0.12, 0, WALL_H - 0.2, 5.7, mats.led);
    box(0.12, 0.04, 18 - cove * 2, -9.7, WALL_H - 0.2, -3, mats.led);
    box(0.12, 0.04, 18 - cove * 2, 9.7, WALL_H - 0.2, -3, mats.led);

    // ---- Walls (thickness 0.3) ----
    var T = 0.3, midY = WALL_H / 2;
    box(20.6, WALL_H, T, 0, midY, -12.15, mats.plaster);
    box(T, WALL_H, 18.3, -10.15, midY, -2.85, mats.plaster);
    box(T, WALL_H, 18.3, 10.15, midY, -2.85, mats.plaster);
    var southL = box(8.8, WALL_H, T, -5.9, midY, 6.15, mats.plaster);
    var southR = box(8.8, WALL_H, T, 5.9, midY, 6.15, mats.plaster);
    box(3.0, WALL_H - DOOR_H, T, 0, DOOR_H + (WALL_H - DOOR_H) / 2, 6.15, mats.plaster);
    [southL, southR].forEach(obstacleFromBox);

    // Skirting boards (walnut) along the inside of the walls
    box(20, 0.12, 0.025, 0, 0.06, -11.84, mats.walnut);
    box(0.025, 0.12, 18, -9.84, 0.06, -3, mats.walnut);
    box(0.025, 0.12, 18, 9.84, 0.06, -3, mats.walnut);
    box(8.0, 0.12, 0.025, -6, 0.06, 5.84, mats.walnut);
    box(8.0, 0.12, 0.025, 6, 0.06, 5.84, mats.walnut);

    // Windows with charcoal frames either side of the entrance
    [-5.9, 5.9].forEach(function (x) {
      box(6.0, 1.6, 0.02, x, 1.9, 6.33, mats.glass);
      box(6.1, 0.07, 0.08, x, 2.75, 6.32, mats.charcoal);
      box(6.1, 0.07, 0.08, x, 1.05, 6.32, mats.charcoal);
      box(0.07, 1.7, 0.08, x - 3.02, 1.9, 6.32, mats.charcoal);
      box(0.07, 1.7, 0.08, x + 3.02, 1.9, 6.32, mats.charcoal);
      box(0.05, 1.6, 0.04, x, 1.9, 6.34, mats.charcoal);
    });
    // Entrance glass doors and walnut door frame
    box(3.0, DOOR_H, 0.02, 0, DOOR_H / 2, 6.33, mats.glass);
    box(0.12, DOOR_H + 0.05, 0.24, -1.56, DOOR_H / 2, 6.2, mats.walnut);
    box(0.12, DOOR_H + 0.05, 0.24, 1.56, DOOR_H / 2, 6.2, mats.walnut);
    box(3.24, 0.12, 0.24, 0, DOOR_H + 0.05, 6.2, mats.walnut);
    box(0.05, DOOR_H, 0.06, -1.5, DOOR_H / 2, 6.34, mats.charcoal);
    box(0.05, DOOR_H, 0.06, 1.5, DOOR_H / 2, 6.34, mats.charcoal);

    // ---- Exterior canopy and logo sign (logo hotspot) ----
    box(4.8, 0.12, 1.4, 0, 2.95, 6.9, mats.walnut);
    box(4.6, 0.9, 0.08, 0, 3.4, 7.6, mats.charcoal);
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.6),
      new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'G S ENTERPRISES', 'Crafting Spaces. Creating Experiences.', '#161618', '#f1ece2'), roughness: 0.6 }));
    sign.position.set(0, 3.4, 7.66);
    add(sign, null, 'logo');

    // Side-mounted reception desks; keep a continuous central walking lane.
    function lobbyCounter(x, id, name, mat) {
      var z=5.12;
      var base=box(.94,1.02,.62,x,.51,z,mat,null,id);
      box(1.02,.055,.72,x,1.045,z,mats.marble,null,id);
      box(.88,.10,.03,x,.11,z-.33,mats.charcoal,null,id);
      for(var i=0;i<8;i++)box(.045,.76,.045,x-.38+i*.108,.53,z-.33,mats.walnut,null,id);
      var sign=new THREE.Mesh(new THREE.PlaneGeometry(.91,.29),new THREE.MeshStandardMaterial({map:labelTexture(THREE,name,'G S ENTERPRISES','#1e1d1b','#e4b98a'),roughness:.6}));
      sign.position.set(x,1.38,z-.34); sign.rotation.y=Math.PI;add(sign,null,id);
      // Countertop is the widest physical part.
      obstacles.push({minX:x-.51,maxX:x+.51,minZ:z-.36,maxZ:z+.36});
    }
    lobbyCounter(-1.53,'reception','RECEPTION',mats.walnut);
    lobbyCounter(1.53,'quote','QUOTATION',mats.oak);

    // Lobby project statement and a second permanent brand mark.
    var projectStatement = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.72),
      new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'THIS PROJECT IS AN EXAMPLE OF OUR WORK', 'G S ENTERPRISES · FURNITURE & INTERIORS', '#171719', '#f1ece2'), roughness: 0.5 }));
    projectStatement.position.set(0, 3.25, -11.82);
    add(projectStatement, null, 'logo');

    // ---- WhatsApp panel on the back wall ----
    var waPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5),
      new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'WHATSAPP US', '9324355955', '#1f6f3f', '#f1ece2'), roughness: 0.5 }));
    waPanel.position.set(0, 1.9, -11.83);
    waPanel.rotation.y = Math.PI;
    add(waPanel, null, 'whatsapp');

    // Rear gallery sign is wall-mounted so no display pedestal blocks the rooms.
    var frame=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.7),new THREE.MeshStandardMaterial({map:labelTexture(THREE,'PROJECT GALLERY','Explore designs','#2b2623','#f1ece2'),roughness:.6}));
    frame.position.set(1.18,1.55,-11.8);add(frame,null,'gallery');

    // ---- Service bays: built in local coordinates (wall at z = 0, room at +z) ----
    function bay(svc) {
      var g = new THREE.Group();
      var id = svc.id;
      box(3.4, WALL_H - 0.6, 0.08, 0, (WALL_H - 0.6) / 2, 0.04, mats.walnut, g, id);
      var lbl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55),
        new THREE.MeshStandardMaterial({ map: labelTexture(THREE, svc.name.toUpperCase(), '', '#1e1d1b', '#e4b98a'), roughness: 0.6 }));
      lbl.position.set(0, 2.9, 0.1);
      var roomName = ROOM_NAMES.filter(function (n) { return n.id === id; })[0];
      if (roomName) {
        var brandedRoomPlaque = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42),
          new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'G S ENTERPRISES', roomName.name, '#171719', '#f1ece2'), roughness: 0.55 }));
        brandedRoomPlaque.position.set(0, 2.35, 0.12);
        add(brandedRoomPlaque, g, id);
      }
      add(lbl, g, id);
      if ((svc.id === 'living' || svc.id === 'family')) {
        // Sofa: body, cushions, back cushions, legs; coffee table with a marble top
        box(2.2, 0.20, 0.94, 0, 0.19, 1.5, mats.walnut, g, id);
        box(2.2, 0.32, 0.9, 0, 0.38, 1.5, mats.fabric, g, id);
        [-0.55, 0.55].forEach(function (x) { box(1.0, 0.14, 0.8, x, 0.52, 1.5, mats.fabricLight, g, id); });
        box(2.2, 0.55, 0.18, 0, 0.7, 1.92, mats.fabric, g, id);
        [-0.55, 0.55].forEach(function (x) { box(0.9, 0.36, 0.14, x, 0.85, 1.85, mats.fabricLight, g, id); });
        box(0.2, 0.5, 0.9, -1.15, 0.45, 1.5, mats.fabric, g, id);
        box(0.2, 0.5, 0.9, 1.15, 0.45, 1.5, mats.fabric, g, id);
        [-1.15,1.15].forEach(function(x){box(.22,.075,.93,x,.74,1.5,mats.walnut,g,id);});
        [[-1, 1.1], [1, 1.1], [-1, 1.9], [1, 1.9]].forEach(function (p) { cyl(0.03, 0.14, p[0] * 0.95, 0.07, p[1], mats.walnut, g, id); });
        contact(2.4, 1.1, 0, 1.5, g);
        // Upholstered rug, walnut feature wall, vertical fluting and floor lamp.
        box(3.0,0.025,3.0,0,0.025,2.45,mats.fabricLight,g,id);
        box(3.15,2.65,0.10,0,1.45,0.16,mats.walnut,g,id);
        for(var lf=-5;lf<=5;lf++) box(0.035,2.35,0.035,lf*0.28,1.48,0.23,mats.oak,g,id);
        cyl(0.035,1.9,-1.45,0.95,2.7,mats.metal,g,id);
        cyl(0.24,0.05,-1.45,1.95,2.7,mats.ivory,g,id);
        box(1.1, 0.075, 0.6, 0, 0.42, 3.0, mats.walnut, g, id);
        box(1.02,.04,.52,0,.19,3,mats.oak,g,id);
        [[-0.45, 2.75], [0.45, 2.75], [-0.45, 3.25], [0.45, 3.25]].forEach(function (p) { cyl(0.03, 0.38, p[0], 0.2, p[1], mats.walnut, g, id); });
        contact(1.2, 0.7, 0, 3.0, g);
      } else if ((svc.id === 'bedroom' || svc.id === 'guest')) {
        // Bed: walnut frame, fabric headboard, mattress, pillows, bedside tables
        box(2.4, 1.1, 0.14, 0, 0.55, 0.12, mats.fabric, g, id);
        box(2.2, 0.3, 2.0, 0, 0.2, 1.2, mats.walnut, g, id);
        box(2.1, 0.2, 1.9, 0, 0.45, 1.2, mats.ivory, g, id);
        box(0.8, 0.12, 0.42, -0.5, 0.6, 0.45, mats.fabricLight, g, id);
        box(0.8, 0.12, 0.42, 0.5, 0.6, 0.45, mats.fabricLight, g, id);
        box(0.55, 0.45, 0.4, -1.5, 0.23, 0.35, mats.walnut, g, id);
        box(0.55, 0.45, 0.4, 1.5, 0.23, 0.35, mats.walnut, g, id);
        [-1.5,1.5].forEach(function(x){for(var j=0;j<2;j++){box(.49,.19,.028,x,.13+j*.22,.57,mats.oak,g,id);box(.19,.025,.045,x,.15+j*.22,.6,mats.metal,g,id);}});
        box(2.25,.42,.09,0,.34,2.22,mats.walnut,g,id);
        box(2.05,.08,1.04,0,.62,1.68,mats.fabricLight,g,id);
        contact(2.6, 2.2, 0, 1.2, g);
        // Full-width upholstered headboard, fluted walnut panel and bedside pendants.
        box(2.9,2.25,0.08,0,1.55,0.18,mats.walnut,g,id);
        box(2.65,1.05,0.08,0,1.75,0.25,mats.fabric,g,id);
        for(var bf=-5;bf<=5;bf++) box(0.035,1.95,0.035,bf*0.27,1.72,0.30,mats.oak,g,id);
        box(3.0,0.025,3.0,0,0.025,2.0,mats.fabricLight,g,id);
        [-1.5,1.5].forEach(function(x){cyl(0.025,0.38,x,2.65,0.1,mats.metal,g,id);cyl(0.14,0.08,x,2.42,0.1,mats.led,g,id);});
      } else if (svc.id === 'tv') {
        // TV wall: walnut slatted panel, lacquered unit with handles, glossy TV
        box(2.6, 0.5, 0.45, 0, 0.25, 0.4, mats.walnut, g, id);
        [-.85,0,.85].forEach(function(x){box(.8,.40,.04,x,.26,.65,mats.oak,g,id);});
        for (var i = -4; i <= 4; i++) box(0.08, 2.2, 0.06, i * 0.3, 1.5, 0.12, mats.walnut, g, id);
        box(1.6, 0.9, 0.05, 0, 1.5, 0.35, mats.tv, g, id);
        for (var h = -1; h <= 1; h += 2) box(0.4, 0.02, 0.02, h * 0.55, 0.48, 0.65, mats.metal, g, id);
        box(0.8, 0.1, 0.12, 0, 0.12, 0.6, mats.charcoal, g, id);
        // Floating console lighting and a compact soundbar beneath the screen.
        box(2.5,0.035,0.035,0,0.12,0.72,mats.led,g,id);
        box(0.9,0.08,0.12,0,0.91,0.43,mats.charcoal,g,id);
        contact(2.7, 0.6, 0, 0.5, g);
      } else if (svc.id === 'kitchen') {
        // Base run with door panels and bar handles, marble top, wall units, island
        box(3.0, 0.9, 0.6, 0, 0.45, 0.3, mats.oak, g, id);
        [-0.75, 0, 0.75].forEach(function (x) {
          box(0.72, 0.8, 0.02, x, 0.45, 0.62, mats.oak, g, id);
          box(0.5, 0.02, 0.02, x, 0.7, 0.64, mats.metal, g, id);
        });
        box(3.08, 0.04, 0.66, 0, 0.92, 0.32, mats.marble, g, id);
        box(3.0, 0.8, 0.35, 0, 2.1, 0.18, mats.walnut, g, id);
        [-1.11,-.37,.37,1.11].forEach(function(x){box(.70,.73,.035,x,2.1,.38,mats.oak,g,id);box(.19,.022,.038,x,1.80,.405,mats.metal,g,id);});
        box(2.95,.025,.06,0,1.66,.39,mats.led,g,id);
        box(2.0, 0.9, 0.9, 0, 0.45, 2.2, mats.walnut, g, id);
        for(var isl=-4;isl<=4;isl++)box(.035,.77,.035,isl*.21,.46,2.67,mats.oak,g,id);
        box(2.1, 0.04, 1.0, 0, 0.92, 2.2, mats.marble, g, id);
        // Sink, mixer tap, induction hob, oven front and integrated tall fridge.
        box(0.72,0.055,0.42,-0.75,0.97,0.34,mats.charcoal,g,id);
        box(0.58,0.025,0.30,-0.75,1.005,0.34,mats.metal,g,id);
        cyl(0.025,0.28,-0.75,1.14,0.13,mats.metal,g,id);
        box(0.62,0.035,0.42,0.78,0.97,0.34,mats.tv,g,id);
        box(0.56,0.035,0.035,0.78,1.0,0.57,mats.metal,g,id);
        box(0.55,0.9,0.045,0.78,0.44,0.64,mats.charcoal,g,id);
        box(0.5,2.25,0.58,-1.48,1.18,0.30,mats.lacquer,g,id);
        box(0.035,0.5,0.04,-1.48,1.2,0.62,mats.metal,g,id);
        contact(3.1, 0.7, 0, 0.3, g);
      } else if (svc.id === 'wardrobe') {
        // Carcass, three doors with vertical handles, plinth
        box(3.0, 0.1, 0.6, 0, 0.05, 0.3, mats.charcoal, g, id);
        box(3.0, 2.5, 0.6, 0, 1.35, 0.3, mats.walnut, g, id);
        for (var d = -1; d <= 1; d++) {
          box(0.95, 2.4, 0.03, d * 1.0, 1.35, 0.63, mats.oak, g, id);
          box(0.03, 0.5, 0.03, d * 1.0 + (d < 0 ? 0.35 : -0.35), 1.35, 0.66, mats.metal, g, id);
        }
        // Dressing mirror and floating vanity.
        box(0.75,1.8,0.045,-1.25,1.2,0.72,mats.glass,g,id);
        box(1.25,0.06,0.48,1.0,0.82,1.0,mats.walnut,g,id);
        box(1.2,0.05,0.42,1.0,0.88,1.0,mats.marble,g,id);
        box(0.06,0.76,0.06,0.55,0.42,1.0,mats.metal,g,id);
        box(0.06,0.76,0.06,1.45,0.42,1.0,mats.metal,g,id);
        contact(3.1, 0.7, 0, 0.3, g);
      } else if (svc.id === 'dining') {
        // Dedicated dining room with a six-seat walnut dining set and crockery cabinet.
        box(2.5, 0.08, 1.15, 0, 0.78, 1.45, mats.walnut, g, id);
        [-.9,.9].forEach(function(x){[-.42,.42].forEach(function(z){box(.095,.73,.095,x,.365,1.45+z,mats.walnut,g,id);});});
        box(2.1,.11,.08,0,.66,1.0,mats.oak,g,id);
        box(2.1,.11,.08,0,.66,1.9,mats.oak,g,id);
        [[-1.0,0.85],[-1.0,2.05],[1.0,0.85],[1.0,2.05]].forEach(function(p){
          box(0.55,0.08,0.52,p[0],0.48,p[1],mats.fabricLight,g,id);
          box(0.55,0.55,0.08,p[0],0.78,p[1]+0.28,mats.oak,g,id);
          [-.2,.2].forEach(function(dx){[-.18,.18].forEach(function(dz){box(.05,.44,.05,p[0]+dx,.22,p[1]+dz,mats.walnut,g,id);});});
        });
        box(2.2,1.9,0.5,0,0.95,0.38,mats.walnut,g,id);
        box(2.0,0.08,0.54,0,1.75,0.65,mats.marble,g,id);
        contact(2.7,1.5,0,1.45,g);
      } else if (svc.id === 'custom') {
        // Bespoke storage room: full-height wardrobe, shoe cabinet and floating shelves.
        box(2.8,2.65,0.62,0,1.38,0.35,mats.walnut,g,id);
        for(var cd=-1;cd<=1;cd++){
          box(0.88,2.48,0.035,cd*0.92,1.38,0.69,mats.oak,g,id);
          box(0.025,0.55,0.04,cd*0.92+(cd<0?0.32:-0.32),1.38,0.72,mats.metal,g,id);
        }
        box(2.8,0.72,0.55,0,0.36,2.0,mats.walnut,g,id);
        [-.9,0,.9].forEach(function(x){box(.85,.61,.035,x,.36,2.29,mats.oak,g,id);box(.26,.025,.04,x,.57,2.32,mats.metal,g,id);});
        box(2.9,0.05,0.62,0,0.75,2.0,mats.marble,g,id);
        box(2.2,0.08,0.3,0,2.35,0.12,mats.oak,g,id);
        contact(3.0,2.6,0,1.2,g);
      } else if (svc.id === 'office') {
        // Desk with metal legs, monitor, chair
        box(2.0, 0.065, 0.8, 0, 0.75, 0.9, mats.walnut, g, id);
        box(.53,.64,.70,.67,.35,.91,mats.walnut,g,id);
        for(var j=0;j<3;j++){box(.47,.19,.035,.67,.14+j*.21,1.28,mats.oak,g,id);box(.22,.024,.04,.67,.17+j*.21,1.31,mats.metal,g,id);}
        [[-0.9, 0.5], [0.9, 0.5], [-0.9, 1.3], [0.9, 1.3]].forEach(function (p) { box(.07,.73,.07,p[0],.37,p[1],mats.walnut,g,id); });
        box(0.6, 0.36, 0.03, 0, 1.0, 0.45, mats.tv, g, id);
        cyl(0.04, 0.02, 0, 0.78, 0.7, mats.metal, g, id);
        box(0.6, 0.08, 0.55, 0, 0.5, 1.9, mats.fabric, g, id);
        box(0.6, 0.55, 0.06, 0, 0.8, 2.1, mats.fabric, g, id);
        cyl(0.03, 0.4, 0, 0.2, 1.9, mats.metal, g, id);
        box(1.0, 1.8, 0.5, 1.2, 0.9, 0.3, mats.oak, g, id);
        contact(2.1, 0.9, 0, 0.9, g);
      }

      if (svc.wall === 'west') { g.position.set(-10, 0, svc.z); g.rotation.y = Math.PI / 2; }
      else if (svc.wall === 'east') { g.position.set(10, 0, svc.z); g.rotation.y = -Math.PI / 2; }
      world.add(g);
      return g;
    }

    SERVICES.forEach(function (svc) {
      var g2 = bay(svc);
      g2.updateMatrixWorld(true);
      g2.traverse(function(mesh){
        if(!mesh.isMesh||mesh.geometry===contactGeo)return;
        var b2=new THREE.Box3().setFromObject(mesh);
        if(b2.max.y<.12||b2.min.y>1.65||b2.max.x-b2.min.x<.09||b2.max.z-b2.min.z<.09)return;
        obstacles.push({minX:b2.min.x,maxX:b2.max.x,minZ:b2.min.z,maxZ:b2.max.z});
      });
    });

    // ---- Central corridor partitions: ten separate furnished rooms ----
    function buildRoomPartition(side, rooms) {
      var wallX = side === 'west' ? -2.15 : 2.15;
      var half = 0.78, openings = rooms.map(function(r){return r.z;}).sort(function(a,b){return a-b;});
      var cursor = ROOM.minZ;
      openings.forEach(function(center){
        var start = center-half;
        if(start>cursor){
          var len=start-cursor;
          var wall=box(0.22,WALL_H,len,wallX,WALL_H/2,(cursor+start)/2,mats.plaster);
          obstacleFromBox(wall);
        }
        cursor=center+half;
      });
      if(cursor<ROOM.maxZ){
        var tail=box(0.22,WALL_H,ROOM.maxZ-cursor,wallX,WALL_H/2,(cursor+ROOM.maxZ)/2,mats.plaster);
        obstacleFromBox(tail);
      }
      rooms.forEach(function(r){
        box(0.24,2.62,0.12,wallX,1.31,r.z-half,mats.walnut);
        box(0.24,2.62,0.12,wallX,1.31,r.z+half,mats.walnut);
        box(0.24,0.14,1.68,wallX,2.62,r.z,mats.walnut);
        var leaf=new THREE.Group();
        leaf.position.set(wallX,0,r.z-half);
        box(0.10,2.48,1.56,0,1.24,0.78,mats.walnut,leaf,'door:'+r.id);
        [-.057,.057].forEach(function(x){[.33,.92,1.66,2.19].forEach(function(y){box(.028,.37,1.28,x,y,.78,mats.oak,leaf,'door:'+r.id);});});
        box(0.035,0.48,0.045,side==='west'?0.08:-0.08,1.25,1.34,mats.metal,leaf,'door:'+r.id);
        world.add(leaf); doors[r.id]=leaf; leaf.userData.swing=side==='west'?-Math.PI/2:Math.PI/2; leaf.userData.opened=false; var barrier={minX:wallX-.12,maxX:wallX+.12,minZ:r.z-half,maxZ:r.z+half}; obstacles.push(barrier); leaf.userData.barrier=barrier;
        var person=ROOM_NAMES.filter(function(n){return n.id===r.id;})[0];
        if(person){
          var plaque=new THREE.Mesh(new THREE.PlaneGeometry(1.72,0.42),
            new THREE.MeshStandardMaterial({map:labelTexture(THREE,person.name,'G S ENTERPRISES','#171719','#f1ece2'),roughness:0.5}));
          plaque.position.set(wallX+(side==='west'?0.18:-0.18),2.92,r.z);
          plaque.rotation.y=side==='west'?Math.PI/2:-Math.PI/2;
          add(plaque,null,'door:'+r.id);
        }
      });
    }
    buildRoomPartition('west',SERVICES.filter(function(r){return r.wall==='west';}));
    buildRoomPartition('east',SERVICES.filter(function(r){return r.wall==='east';}));
    // Cross-walls separate each room from its neighbours, creating a ten-room residence.
    [1.75,-1.75,-5.25,-8.75].forEach(function(z){
      var westWall=box(7.85,WALL_H,0.22,-6.075,WALL_H/2,z,mats.plaster);
      var eastWall=box(7.85,WALL_H,0.22,6.075,WALL_H/2,z,mats.plaster);
      obstacleFromBox(westWall); obstacleFromBox(eastWall);
    });

    // ---- Teleport markers (floor discs) and where the camera stands for each ----
    var markers = [
      { id: 'entrance', label: 'Entrance lobby', x: 0, z: 4.6, look: [0, 0] },
      { id: 'reception', label: 'Reception', x: -0.85, z: 4.02, look: [-1.53, 5.12] },
      { id: 'quote', label: 'Quotation desk', x: 0.85, z: 4.02, look: [1.53, 5.12] },
      ...SERVICES.map(function(r){var x=r.wall==='west'?-4.6:4.6;return {id:r.id,label:r.name+' · '+r.person,x:x,z:r.z,look:[r.wall==='west'?-10:10,r.z]};}),
      { id: 'gallery', label: 'Project gallery', x: 0, z: -10.8, look: [1.18, -11.8] }
    ];
    var discGeo = new THREE.CircleGeometry(0.4, 32);
    markers.forEach(function (m, i) {
      m.yaw = Math.atan2(-(m.look[0] - m.x), -(m.look[1] - m.z));
      var disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: 0xa8744a, emissive: 0x5a3d2b, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(m.x, 0.012, m.z);
      disc.userData.hotspot = 'tp:' + i;
      hotspots.push(disc);
      world.add(disc);
    });

    // ---- Lights: soft sky/bounce, warm sun through the windows, warm interior lamps ----
    scene.add(new THREE.HemisphereLight(0xfff3e2, 0x3a3026, 0.6));
    var key = new THREE.DirectionalLight(0xfff1dc, 0.85);
    key.position.set(-4, 9, 12);
    key.castShadow = shadows;
    if (shadows) {
      key.shadow.mapSize.set(shadowSize, shadowSize);
      key.shadow.camera.left = -14; key.shadow.camera.right = 14;
      key.shadow.camera.top = 12; key.shadow.camera.bottom = -14;
      key.shadow.camera.near = 1; key.shadow.camera.far = 32;
      key.shadow.bias = -0.0004;
      key.shadow.radius = 3;
    }
    scene.add(key);
    scene.add(key.target);
    [[-5, WALL_H - 0.4, -8], [5, WALL_H - 0.4, -8], [-5, WALL_H - 0.4, -1.5], [5, WALL_H - 0.4, -1.5]].forEach(function (p) {
      var pl = new THREE.PointLight(0xffd9a0, 0.45, 9);
      pl.position.set(p[0], p[1], p[2]);
      scene.add(pl);
    });

    var spawn = markers[0];
    return {
      scene: scene, obstacles: obstacles, hotspots: hotspots, markers: markers, room: ROOM, floor: floor, doors: doors,
      spawn: { x: spawn.x, z: spawn.z, yaw: spawn.yaw },
      intro: { from: { x: 0, z: 14, yaw: 0 }, to: { x: spawn.x, z: spawn.z, yaw: spawn.yaw }, seconds: 4 },
      keyLight: key
    };
  }

  return { build: build, SERVICES: SERVICES, ROOM: ROOM };
});
