// Mejoras de uso y de información para el público.
// Cada bloque va aparte y protegido: si uno falla, los demás siguen funcionando.
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const guardia=(nombre,fn)=>{try{fn()}catch(error){console.warn("Indecol · "+nombre,error)}};
 const leer=(clave,defecto)=>{try{const valor=localStorage.getItem(clave);return valor===null?defecto:valor}catch(e){return defecto}};
 const guardar=(clave,valor)=>{try{localStorage.setItem(clave,valor)}catch(e){}};
 const seguro=texto=>String(texto).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const movimientoReducido=matchMedia("(prefers-reduced-motion:reduce)");
 document.documentElement.classList.add("ex-js");

 // ---------- aviso breve que desaparece solo ----------
 let temporizadorAviso=0;
 function avisar(texto){
  let caja=$("exAviso");
  if(!caja){caja=document.createElement("div");caja.id="exAviso";caja.setAttribute("role","status");caja.setAttribute("aria-live","polite");document.body.appendChild(caja)}
  caja.textContent=texto;caja.classList.add("visible");
  clearTimeout(temporizadorAviso);temporizadorAviso=setTimeout(()=>caja.classList.remove("visible"),2600);
 }
 async function copiar(texto){
  try{await navigator.clipboard.writeText(texto);return true}catch(e){}
  try{const area=document.createElement("textarea");area.value=texto;area.style.cssText="position:fixed;opacity:0";document.body.appendChild(area);area.select();const bien=document.execCommand("copy");area.remove();return bien}catch(e){return false}
 }

 // ---------- preferencias: tema, tamaño de letra y sonido ----------
 const preferencias={tema:leer("indecol_tema","claro")==="oscuro"?"oscuro":"claro",letra:Number(leer("indecol_letra","0"))||0};
 function aplicarPreferencias(){
  document.documentElement.dataset.tema=preferencias.tema;
  document.body.style.zoom=[1,1.1,1.22][preferencias.letra]||1;
 }

 // ---------- panel flotante: ayuda inmediata y preferencias ----------
 guardia("dock",()=>{
  const AYUDA=[
   ["123","Emergencias","Peligro inmediato o un hecho en curso","tel:123"],
   ["141","ICBF","Niñas, niños y adolescentes en riesgo","tel:141"],
   ["155","Línea 155","Violencias contra la mujer","tel:155"],
   ["165","Gaula","Extorsión y secuestro","tel:165"],
   ["122","Fiscalía","Denuncias y orientación","tel:122"],
   ["01 8000 52 20 20","Trata de personas","Línea nacional","tel:018000522020"]
  ];
  const dock=document.createElement("div");dock.className="ex-dock";
  dock.innerHTML=`
   <div class="ex-panel" id="exPanelAyuda" role="dialog" aria-label="Ayuda inmediata" hidden>
    <h3>¿Necesitas ayuda ahora?</h3>
    <p>Si estás en peligro, llama al <strong>123</strong>. Indecol no recibe denuncias; estos son canales oficiales.</p>
    <ul>${AYUDA.map(([numero,nombre,texto,href])=>`<li><a href="${href}"><b>${numero}</b><span><strong>${nombre}</strong>${texto}</span></a></li>`).join("")}</ul>
    <a class="ex-panel-enlace" href="#guia" data-cerrar>Ver todos los canales y dónde denunciar</a>
   </div>
   <div class="ex-panel" id="exPanelPrefs" role="dialog" aria-label="Preferencias de lectura" hidden>
    <h3>Preferencias</h3>
    <fieldset><legend>Tema</legend><div class="ex-opciones" data-grupo="tema">
     <button type="button" data-valor="claro">Claro</button><button type="button" data-valor="oscuro">Oscuro</button></div></fieldset>
    <fieldset><legend>Tamaño de letra</legend><div class="ex-opciones" data-grupo="letra">
     <button type="button" data-valor="0">Normal</button><button type="button" data-valor="1">Grande</button><button type="button" data-valor="2">Muy grande</button></div></fieldset>
    <fieldset><legend>Sonidos del quiz</legend><div class="ex-opciones" data-grupo="sonido">
     <button type="button" data-valor="1">Activados</button><button type="button" data-valor="0">Silenciados</button></div></fieldset>
   </div>
   <div class="ex-panel ex-panel-buscar" id="exPanelBuscar" role="dialog" aria-label="Buscar en Indecol" hidden>
    <h3>Buscar en Indecol</h3>
    <label class="ex-buscar-campo"><span class="ex-sr">Escribe un municipio, un delito o una sección</span><input type="search" id="exBuscarCampo" placeholder="Municipio, delito o sección…" autocomplete="off"></label>
    <div id="exBuscarResultados" aria-live="polite"></div>
   </div>
   <div class="ex-panel" id="exPanelInstalar" role="dialog" aria-label="Instalar la app" hidden>
    <h3>Instalar Indecol</h3>
    <p>Úsala como una app en tu celular: abre con un toque desde la pantalla de inicio y se actualiza sola.</p>
    <ol class="ex-pasos-instalar">
     <li>Abre esta página en <strong>Chrome</strong> (Android).</li>
     <li>Toca los <strong>tres puntos ⋮</strong> arriba a la derecha.</li>
     <li>Elige <strong>«Instalar app»</strong> o <strong>«Añadir a la pantalla de inicio»</strong>.</li>
    </ol>
    <p class="ex-instalar-nota">En iPhone: botón Compartir y luego «Añadir a pantalla de inicio».</p>
    <button type="button" class="ex-accion ex-instalar-ya" hidden>Instalar ahora</button>
   </div>
   <button type="button" class="ex-tab" aria-expanded="false" aria-controls="exGrupo" aria-label="Mostrar botones de ayuda, lectura e instalación"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
   <div class="ex-grupo" id="exGrupo" hidden>
   <button type="button" class="ex-boton ex-buscar" aria-expanded="false" aria-controls="exPanelBuscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>Buscar</span></button>
   <button type="button" class="ex-boton ex-ayuda" aria-expanded="false" aria-controls="exPanelAyuda"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg><span>Ayuda</span></button>
   <button type="button" class="ex-boton ex-prefs" aria-expanded="false" aria-controls="exPanelPrefs" aria-label="Preferencias de lectura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18l5-12 5 12M5 14h6M15 18l3.5-8L22 18M16.4 15.5h4.2"/></svg><span>Aa</span></button>
   <button type="button" class="ex-boton ex-instalar" aria-expanded="false" aria-controls="exPanelInstalar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M5 20h14"/></svg><span>Instalar app</span></button>
   </div>`;
  document.body.appendChild(dock);
  const paneles={ayuda:$("exPanelAyuda"),prefs:$("exPanelPrefs"),instalar:$("exPanelInstalar"),buscar:$("exPanelBuscar")};
  const botones={ayuda:dock.querySelector(".ex-ayuda"),prefs:dock.querySelector(".ex-prefs"),instalar:dock.querySelector(".ex-instalar"),buscar:dock.querySelector(".ex-buscar")};
  const tab=dock.querySelector(".ex-tab"),grupo=$("exGrupo");
  const mostrarGrupo=ver=>{
   grupo.hidden=!ver;tab.setAttribute("aria-expanded",String(ver));dock.classList.toggle("ex-abierto",ver);
   tab.setAttribute("aria-label",ver?"Ocultar los botones":"Mostrar botones de ayuda, lectura e instalación");
   if(!ver)cerrar();
  };
  tab.addEventListener("click",()=>mostrarGrupo(grupo.hidden));
  // si ya está instalada (se abrió como app) no tiene sentido ofrecer instalarla
  if(matchMedia("(display-mode: standalone)").matches||navigator.standalone)botones.instalar.hidden=true;
  let instalador=null;const ya=dock.querySelector(".ex-instalar-ya");
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();instalador=e;ya.hidden=false});
  ya.addEventListener("click",async()=>{if(!instalador)return;instalador.prompt();await instalador.userChoice.catch(()=>{});instalador=null;ya.hidden=true;cerrar()});
  addEventListener("appinstalled",()=>{botones.instalar.hidden=true;cerrar()});
  const cerrar=()=>Object.keys(paneles).forEach(k=>{paneles[k].hidden=true;botones[k].setAttribute("aria-expanded","false")});
  Object.keys(botones).forEach(k=>botones[k].addEventListener("click",()=>{
   const abrir=paneles[k].hidden;cerrar();
   if(abrir){paneles[k].hidden=false;botones[k].setAttribute("aria-expanded","true");paneles[k].querySelector("input,a,button")?.focus({preventScroll:true})}
  }));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(!paneles.ayuda.hidden||!paneles.prefs.hidden||!paneles.instalar.hidden||!paneles.buscar.hidden)){cerrar();}});
  document.addEventListener("click",e=>{if(!dock.contains(e.target)){mostrarGrupo(false)}else if(e.target.closest("[data-cerrar]"))cerrar()});
  const marcar=()=>{
   const actuales={tema:preferencias.tema,letra:String(preferencias.letra),sonido:leer("indecol_quiz_sonido","1")==="0"?"0":"1"};
   dock.querySelectorAll(".ex-opciones").forEach(grupo=>grupo.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.valor===actuales[grupo.dataset.grupo]))));
  };
  dock.querySelectorAll(".ex-opciones button").forEach(b=>b.addEventListener("click",()=>{
   const grupo=b.parentElement.dataset.grupo,valor=b.dataset.valor;
   if(grupo==="tema"){preferencias.tema=valor;guardar("indecol_tema",valor)}
   else if(grupo==="letra"){preferencias.letra=Number(valor);guardar("indecol_letra",valor)}
   else{guardar("indecol_quiz_sonido",valor);document.querySelector(".jv-sonido")?.dispatchEvent(new CustomEvent("indecol-sonido"))}
   aplicarPreferencias();marcar();
  }));
  marcar();
 });
 aplicarPreferencias();

 // ---------- barra de progreso de lectura y entrada suave de los bloques ----------
 guardia("progreso",()=>{
  const barra=document.createElement("div");barra.className="ex-progreso";barra.setAttribute("aria-hidden","true");barra.innerHTML="<i></i>";document.body.prepend(barra);
  let pendiente=false;
  const medir=()=>{pendiente=false;const alto=document.documentElement.scrollHeight-innerHeight;barra.firstChild.style.transform=`scaleX(${alto>0?Math.min(1,scrollY/alto):0})`};
  addEventListener("scroll",()=>{if(!pendiente){pendiente=true;requestAnimationFrame(medir)}},{passive:true});
  addEventListener("hashchange",()=>setTimeout(medir,100));
 });
 guardia("entrada",()=>{
  if(movimientoReducido.matches||!("IntersectionObserver" in window))return;
  const observador=new IntersectionObserver(entradas=>entradas.forEach(e=>{if(e.isIntersecting){e.target.classList.add("ex-in");observador.unobserve(e.target)}}),{rootMargin:"0px 0px -8% 0px",threshold:.08});
  const marcar=()=>document.querySelectorAll(".accesos a,.data-panel.hd-ancla,.rpubs-card,.info-video-slot,.ex-seccion,.ex-resumen3").forEach(item=>{
   if(item.dataset.exVisto)return;item.dataset.exVisto="1";
   const caja=item.getBoundingClientRect();
   if(caja.width&&caja.top<innerHeight*.9)return; // lo que ya se ve no se oculta
   item.classList.add("ex-reveal");observador.observe(item);
  });
  marcar();setTimeout(marcar,1500);addEventListener("hashchange",()=>setTimeout(marcar,400));
 });

 // ---------- inicio: cifra principal animada ----------
 guardia("portada",()=>{
  const cifra=$("heroRecordCount");
  if(cifra&&typeof animarNumero==="function"&&typeof CATALOGO!=="undefined"){cifra.dataset.countValue=CATALOGO.totalCases;animarNumero(cifra)}
 });

 // ---------- avisos de cómo leer las cifras (Análisis, Tu zona y Dashboard) ----------
 guardia("avisos",()=>{
  const MESES_A=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const cob=typeof CATALOGO!=="undefined"?(CATALOGO.yearCoverage||[]).at(-1):null;
  const corteTxt=cob&&cob.monthsAvailable?.length?` <span class="ex-corte">Datos hasta ${MESES_A[Math.max(...cob.monthsAvailable)-1]} de ${cob.year}; ese último año está incompleto.</span>`:"";
  const texto=`<aside class="ex-aviso-datos" role="note"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg><p><strong>Cómo leer estas cifras.</strong> Son casos <em>reportados</em>, no todo lo que ocurre. Más casos no significa que un lugar sea más peligroso: depende de cuántas personas viven allí y de cuánto se denuncia. <a href="#guia">Ver la metodología y sus límites</a>.${corteTxt}</p></aside>`;
  ["analisis","tu-zona","dashboard"].forEach(id=>{
   const cab=document.querySelector(`#${id} .pg-cab`)||document.querySelector(`#${id} .blk > p`);
   if(cab)cab.insertAdjacentHTML("afterend",texto);
  });
 });

 // ---------- inicio: datos útiles, sabías que, citar, imprimir ----------
 guardia("inicio",()=>{
  const ancla=$("proyecto");if(!ancla||typeof CATALOGO==="undefined")return;
  const f=n=>typeof fmtData==="function"?fmtData(n):Number(n).toLocaleString("es-CO");
  const MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const cobertura=CATALOGO.yearCoverage||[],ultima=cobertura.at(-1);
  const mesFinal=ultima&&ultima.monthsAvailable?.length?MESES[Math.max(...ultima.monthsAvailable)-1]:"";
  const corte=CATALOGO.sourceMetadata?.modifiedAt?new Date(CATALOGO.sourceMetadata.modifiedAt):null;
  const fechaCorte=corte&&!isNaN(corte)?`${corte.getDate()} de ${MESES[corte.getMonth()]} de ${corte.getFullYear()}`:"";
  // datos curiosos calculados con la propia base
  const datos=[];
  guardia("sabias-que",()=>{
   const total=CATALOGO.totalCases,delitos=DELITOS_DATA.map(c=>({n:c.name,v:casos(c)})).filter(c=>c.v>0).sort((a,b)=>b.v-a.v);
   if(delitos[0])datos.push([`${typeof porcentaje==="function"?porcentaje(delitos[0].v,total):""}`,`de todos los casos son «${delitos[0].n}», el delito con más reportes (${f(delitos[0].v)}).`]);
   const anios=[...totalAnual].filter(([y])=>periodosCompletos.has(y)).sort((a,b)=>b[1]-a[1]);
   if(anios[0])datos.push([String(anios[0][0]),`es el año completo con más casos reportados: ${f(anios[0][1])}.`]);
   const dep=[...departmentTotals].sort((a,b)=>b[1]-a[1])[0];
   if(dep){const nombre=mapaDepartamentos.departments.find(d=>d.key===dep[0])?.name;datos.push([nombre,`es el departamento con más casos (${f(dep[1])}), el ${porcentaje(dep[1],totalTerritorialRecords)} de los que tienen departamento identificado.`])}
   const muni=[...zonaMunicipios.values()].sort((a,b)=>b.records-a.records)[0];
   if(muni)datos.push([muni.name,`es el municipio con más casos reportados (${f(muni.records)}), pero también es de los más poblados.`]);
  });
  const cita=`Indecol. (2026). Indicadores de delitos en Colombia [Sitio web]. SENA, programa Técnico en Programación para Analítica de Datos, ficha 3489367. https://indecolsena-alt.github.io/Indecol/ . Datos: Policía Nacional de Colombia, SIEDCO, ${CATALOGO.years[0]}–${CATALOGO.years.at(-1)}.`;
  const seccion=document.createElement("section");seccion.className="blk ex-seccion";seccion.id="datos-utiles";
  seccion.innerHTML=`
   <h2>Antes de explorar</h2>
   <div class="ex-estado">
    ${fechaCorte?`<div><span>Base cargada</span><strong>${fechaCorte}</strong></div>`:""}
    <div><span>Datos hasta</span><strong>${mesFinal?`${mesFinal} de ${ultima.year}`:CATALOGO.years.at(-1)}</strong></div>
    <div><span>Registros</span><strong>${f(CATALOGO.totalRecords)}</strong></div>
    <div><span>Fuente</span><strong>SIEDCO · Policía Nacional</strong></div>
   </div>
   <h3>Indecol en tres pasos</h3>
   <ol class="ex-pasos">
    <li><b>1</b><div><strong>Mira tu lugar.</strong> En <a href="#tu-zona">Tu zona</a> elige tu municipio y los años que quieres revisar.</div></li>
    <li><b>2</b><div><strong>Compara.</strong> En <a href="#analisis">Análisis</a> contrasta departamentos y periodos, y mira cómo cambió cada año.</div></li>
    <li><b>3</b><div><strong>Actúa.</strong> En <a href="#jovenes">Jóvenes</a> y la <a href="#guia">Guía</a> encuentras cómo prevenir y dónde denunciar.</div></li>
   </ol>
   ${datos.length?`<h3>¿Sabías que…?</h3><div class="ex-sabias" id="exSabias" aria-live="polite">${datos.map(([cifra,texto],i)=>`<p${i?" hidden":""}><strong>${seguro(cifra)}</strong> ${seguro(texto)}</p>`).join("")}<div class="ex-sabias-nav">${datos.map((_,i)=>`<button type="button" aria-label="Dato ${i+1}" aria-pressed="${i===0}" data-i="${i}"></button>`).join("")}</div></div>`:""}
   <div class="ex-cita">
    <h3>Cómo citar Indecol</h3>
    <p id="exCita">${seguro(cita)}</p>
    <p class="ex-uso">Puedes consultar, citar y compartir estas cifras mencionando a Indecol y a la Policía Nacional como fuente original. Indecol es un proyecto formativo y no es un sitio oficial de la Policía.</p>
    <div class="ex-botones"><button type="button" class="ex-accion" id="exCopiarCita">Copiar la cita</button><a class="ex-accion" href="#tu-zona" id="exIrDescarga">Descargar los datos en CSV</a></div>
   </div>`;
  ancla.before(seccion);
  $("exCopiarCita").addEventListener("click",async()=>avisar(await copiar(cita)?"Cita copiada":"No se pudo copiar; selecciónala y cópiala"));
  // el dato de «¿Sabías que…?» cambia solo y también con los puntos
  const caja=$("exSabias");
  if(caja){
   const parrafos=[...caja.querySelectorAll("p")],puntos=[...caja.querySelectorAll(".ex-sabias-nav button")];let actual=0,reloj=0;
   const ir=i=>{actual=i;parrafos.forEach((p,k)=>p.hidden=k!==i);puntos.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===i)))};
   puntos.forEach(b=>b.addEventListener("click",()=>{ir(Number(b.dataset.i));clearInterval(reloj)}));
   if(!movimientoReducido.matches)reloj=setInterval(()=>{if(!document.hidden&&$("inicio").classList.contains("active"))ir((actual+1)%parrafos.length)},7000);
  }
 });

 // ---------- Análisis: comparar dos años y reproducir año por año ----------
 guardia("analisis",()=>{
  const ancla=document.querySelector("#analisis .analysis-narrative");
  const controles=document.querySelector("#analisis .analysis-controls");
  if(!ancla||!controles||typeof DELITOS_DATA==="undefined")return;
  const anios=CATALOGO.years,completos=(CATALOGO.yearCoverage||[]).filter(c=>c.complete).map(c=>c.year);
  const base=completos.length>=2?completos:anios;
  const opciones=anios.map(y=>`<option value="${y}">${typeof etiquetaAnual==="function"?etiquetaAnual(y):y}</option>`).join("");
  const seccion=document.createElement("section");seccion.className="data-panel ex-periodos";seccion.id="exPeriodos";
  seccion.innerHTML=`<h3>Comparar dos años lado a lado</h3>
   <p id="exPeriodosTexto">Elige dos años para ver cuántos casos hubo en cada uno y qué delitos cambiaron más. Sigue el departamento que tengas elegido arriba.</p>
   <div class="ex-periodos-controles"><label>Año A<select id="exAnioA">${opciones}</select></label><span aria-hidden="true">frente a</span><label>Año B<select id="exAnioB">${opciones}</select></label></div>
   <div id="exPeriodosResultado" aria-live="polite"></div>`;
  ancla.before(seccion);
  $("exAnioA").value=String(base.at(-2)??anios[0]);$("exAnioB").value=String(base.at(-1)??anios.at(-1));
  const renderizar=()=>{
   const a=Number($("exAnioA").value),b=Number($("exAnioB").value),destino=$("exPeriodosResultado");
   const rango=y=>({startYear:y,endYear:y});
   const filas=DELITOS_DATA.map(c=>({nombre:c.name,a:registrosDelitoEnArea(c,rango(a)),b:registrosDelitoEnArea(c,rango(b))})).filter(c=>c.a||c.b);
   const totA=filas.reduce((t,c)=>t+c.a,0),totB=filas.reduce((t,c)=>t+c.b,0);
   const cambio=totA?(totB-totA)/totA*100:null;
   const mayor=Math.max(1,...filas.map(c=>Math.max(c.a,c.b)));
   const top=[...filas].sort((x,y)=>(y.a+y.b)-(x.a+x.b)).slice(0,6);
   const parcial=[a,b].filter(y=>typeof anioParcial==="function"&&anioParcial(y));
   const area=typeof nombreAreaAnalisis==="function"?nombreAreaAnalisis():"Colombia";
   const flecha=cambio===null?"":cambio>0?"▲":cambio<0?"▼":"●";
   destino.innerHTML=`<p class="ex-periodos-area">${seguro(area)}</p>
    <div class="ex-periodos-cifras">
     <div><span>${a}</span><strong>${f(totA)}</strong><small>casos</small></div>
     <div class="ex-cambio ${cambio>5?"sube":cambio<-5?"baja":""}"><span>Cambio</span><strong>${cambio===null?"—":`${flecha} ${cambio>0?"+":""}${cambio.toLocaleString("es-CO",{maximumFractionDigits:1})}%`}</strong><small>de ${a} a ${b}</small></div>
     <div><span>${b}</span><strong>${f(totB)}</strong><small>casos</small></div>
    </div>
    <ul class="ex-periodos-barras">${top.map(c=>{const d=c.a?(c.b-c.a)/c.a*100:null;const dt=d===null?"":`<span class="ex-delta ${d>5?"sube":d<-5?"baja":""}" title="Cambio de ${a} a ${b}">${d>0?"▲ +":d<0?"▼ ":"● "}${d.toLocaleString("es-CO",{maximumFractionDigits:1})}%</span>`;return`<li><div class="ex-fila-t"><b>${seguro(c.nombre)}</b>${dt}</div><div class="ex-barra"><small>${a}</small><span class="ex-pista"><i style="width:${c.a/mayor*100}%" title="${a}: ${f(c.a)}"></i></span><em>${f(c.a)}</em></div><div class="ex-barra b"><small>${b}</small><span class="ex-pista"><i style="width:${c.b/mayor*100}%" title="${b}: ${f(c.b)}"></i></span><em>${f(c.b)}</em></div></li>`}).join("")}</ul>
    <p class="ex-leyenda"><span class="a"></span>${a} <span class="b"></span>${b}. Se muestran los seis delitos con más casos entre los dos años.${parcial.length?` ${parcial.join(" y ")} ${parcial.length>1?"son años parciales":"es un año parcial"}: tiene menos meses y la comparación no es justa.`:""}</p>`;
  };
  const f=n=>typeof fmtData==="function"?fmtData(n):Number(n).toLocaleString("es-CO");
  $("exAnioA").addEventListener("change",renderizar);$("exAnioB").addEventListener("change",renderizar);
  renderizar();
  // se vuelve a calcular cuando cambia el territorio elegido arriba
  const titulo=$("analysisScopeTitle");
  if(titulo&&"MutationObserver" in window)new MutationObserver(renderizar).observe(titulo,{childList:true,characterData:true,subtree:true});

  // reproducir los años uno por uno
  const boton=document.createElement("button");boton.type="button";boton.className="ex-play";boton.setAttribute("aria-pressed","false");
  const estado=document.createElement("span");estado.className="ex-play-estado";estado.setAttribute("aria-live","polite");
  const desde=$("analysisYearFrom"),hasta=$("analysisYearTo");
  controles.append(boton,estado);
  let reloj=0,previo=null;
  const rotular=()=>{boton.textContent=reloj?"⏸ Detener":"▶ Reproducir año por año";boton.setAttribute("aria-pressed",String(!!reloj))};
  const detener=restaurar=>{
   clearInterval(reloj);reloj=0;rotular();estado.textContent="";
   if(restaurar&&previo){desde.value=previo[0];hasta.value=previo[1];actualizarAnalisisCompleto();previo=null}
  };
  boton.addEventListener("click",()=>{
   if(reloj){detener(true);return}
   previo=[desde.value,hasta.value];let i=0;
   const paso=()=>{
    if(i>=anios.length){detener(true);return}
    const y=String(anios[i++]);desde.value=y;hasta.value=y;actualizarAnalisisCompleto();
    estado.textContent=`Mostrando ${typeof etiquetaAnual==="function"?etiquetaAnual(Number(y)):y}`;
   };
   reloj=setInterval(paso,2200);rotular();paso();
   document.querySelector("#analisis .map-panel")?.scrollIntoView({behavior:movimientoReducido.matches?"auto":"smooth",block:"start"});
  });
  [desde,hasta].forEach(s=>s.addEventListener("change",()=>{if(reloj){previo=null;detener(false)}}));
  addEventListener("hashchange",()=>{if(reloj)detener(true)});
  rotular();
 });

 // ---------- Tu zona: compartir el enlace y descargar una tarjeta ----------
 guardia("zona",()=>{
  const ubicacion=$("zoneUbicacion");if(!ubicacion)return;
  const TODAS="__all__";
  const selectores={r:"zoneRegion",d:"zoneDepartment",m:"zoneMunicipality",a:"zoneYearFrom",b:"zoneYearTo"};
  function enlaceZona(){
   const url=new URL(location.href);url.search="";url.hash="#tu-zona";
   Object.entries(selectores).forEach(([clave,id])=>{const valor=$(id)?.value;if(valor&&valor!==TODAS)url.searchParams.set(clave,valor)});
   return url.toString();
  }
  const contenedor=document.createElement("span");contenedor.className="ex-zona-acciones";
  contenedor.innerHTML=`<button type="button" class="ex-accion" id="exCompartir"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6"/></svg>Compartir mi zona</button><button type="button" class="ex-accion" id="exTarjeta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10M7.5 10l4.5 4.5 4.5-4.5M5 19h14"/></svg>Descargar tarjeta</button>`;
  ubicacion.after(contenedor);
  $("exCompartir").addEventListener("click",async()=>{
   const enlace=enlaceZona(),lugar=$("zoneMapaLugar")?.textContent||"Colombia";
   if(navigator.share){try{await navigator.share({title:`Indecol · ${lugar}`,text:`Casos reportados en ${lugar}, según el SIEDCO.`,url:enlace});return}catch(e){if(e.name==="AbortError")return}}
   avisar(await copiar(enlace)?"Enlace copiado: lleva a esta misma zona y estos años":"No se pudo copiar el enlace");
  });
  $("exTarjeta").addEventListener("click",()=>dibujarTarjeta().catch(()=>avisar("No se pudo crear la tarjeta")));

  async function dibujarTarjeta(){
   if(document.fonts?.ready)await document.fonts.ready;
   const W=1080,H=1350,lienzo=document.createElement("canvas");lienzo.width=W;lienzo.height=H;
   const g=lienzo.getContext("2d"),fuente="Poppins,'Segoe UI',system-ui,sans-serif";
   const fondo=g.createLinearGradient(0,0,0,H);fondo.addColorStop(0,"#203D56");fondo.addColorStop(1,"#0F2234");g.fillStyle=fondo;g.fillRect(0,0,W,H);
   g.fillStyle="#E6BF8B";g.fillRect(70,90,90,6);
   g.fillStyle="#F0E2CF";g.font=`700 44px ${fuente}`;g.fillText("Indecol",70,160);
   g.font=`500 26px ${fuente}`;g.fillStyle="#E6BF8B";g.fillText("Indicadores de delitos en Colombia",70,204);
   const lugar=$("zoneMapaLugar")?.textContent||"Colombia";
   g.fillStyle="#F0E2CF";g.font=`700 ${lugar.length>22?58:72}px ${fuente}`;
   const lineas=envolver(g,lugar,W-140);lineas.slice(0,2).forEach((l,i)=>g.fillText(l,70,330+i*84));
   const desde=$("zoneYearFrom")?.selectedOptions[0]?.textContent.split(" ·")[0],hasta=$("zoneYearTo")?.selectedOptions[0]?.textContent.split(" ·")[0];
   g.font=`500 30px ${fuente}`;g.fillStyle="#E6BF8B";g.fillText(`Casos reportados · ${desde===hasta?desde:`${desde} a ${hasta}`}`,70,330+Math.min(lineas.length,2)*84+10);
   const items=[...document.querySelectorAll("#zoneMapaFicha > div")].map(d=>[d.querySelector("dt").textContent,d.querySelector("dd").textContent]);
   const top=560,ancho=(W-140-30)/2;
   items.forEach(([rotulo,valor],i)=>{
    const ancha=i===items.length-1&&items.length%2===1,x=70+(ancha?0:(i%2)*(ancho+30)),y=top+Math.floor(i/2)*200,w=ancha?W-140:ancho;
    g.fillStyle="rgba(240,226,207,.08)";redondo(g,x,y,w,170,22);g.fill();
    g.fillStyle="#E6BF8B";g.fillRect(x,y+20,6,130);
    g.fillStyle="#E6BF8B";g.font=`600 22px ${fuente}`;g.fillText(rotulo.toUpperCase(),x+30,y+48);
    g.fillStyle="#F0E2CF";g.font=`700 ${valor.length>26?30:valor.length>16?36:46}px ${fuente}`;
    envolver(g,valor,w-60).slice(0,2).forEach((l,k)=>g.fillText(l,x+30,y+104+k*40));
   });
   g.fillStyle="rgba(240,226,207,.7)";g.font=`400 24px ${fuente}`;
   g.fillText("Casos reportados al SIEDCO (Policía Nacional). No son todos los hechos ocurridos.",70,H-130);
   g.fillText("Consulta tu zona en indecolsena-alt.github.io/Indecol",70,H-86);
   const blob=await new Promise(r=>lienzo.toBlob(r,"image/png"));
   if(!blob)throw new Error("sin imagen");
   const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`indecol-${lugar.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"colombia"}.png`;
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
   avisar("Tarjeta descargada");
  }
  function envolver(g,texto,ancho){
   const palabras=String(texto).split(/\s+/),lineas=[];let actual="";
   palabras.forEach(p=>{const prueba=actual?`${actual} ${p}`:p;if(g.measureText(prueba).width>ancho&&actual){lineas.push(actual);actual=p}else actual=prueba});
   if(actual)lineas.push(actual);return lineas;
  }
  function redondo(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}

  // si el enlace trae una zona (?m=…&a=…&b=…), se aplica al cargar
  const q=new URLSearchParams(location.search);
  if(["r","d","m","a","b"].some(k=>q.has(k))){
   const poner=(id,valor)=>{const s=$(id);if(!s||valor===null||![...s.options].some(o=>o.value===valor))return;s.value=valor;s.dispatchEvent(new Event("change",{bubbles:true}))};
   setTimeout(()=>{poner("zoneYearFrom",q.get("a"));poner("zoneYearTo",q.get("b"));poner("zoneRegion",q.get("r"));poner("zoneDepartment",q.get("d"));poner("zoneMunicipality",q.get("m"))},350);
  }
 });

 // ---------- Delitos: buscar con palabras de todos los días ----------
 guardia("delitos",()=>{
  const campo=$("dvQ");if(!campo)return;
  const FRASES=[["Me robaron el celular o la cartera","Hurto a Personas"],["Me robaron la moto","Hurto a Motocicletas"],["Me robaron el carro","Hurto a Automotores"],["Entraron a robar a mi casa","Hurto a Residencias"],["Me estafaron","Estafa"],["Me amenazan","Amenazas"],["Me piden plata para no hacerme daño","Extorsion"],["Violencia en la casa","Violencia Intrafamiliar"],["Fraude por internet","Delitos Informaticos"],["Acoso o abuso sexual","Delitos Sexuales"],["Me golpearon","Lesiones Personales"]];
  const caja=document.createElement("details");caja.className="ex-frases";
  caja.innerHTML=`<summary>¿No sabes cómo se llama? Busca con tus palabras</summary><div>${FRASES.map(([texto,delito])=>`<button type="button" data-q="${seguro(delito)}">${texto}</button>`).join("")}</div>`;
  campo.after(caja);
  caja.addEventListener("click",e=>{
   const b=e.target.closest("button[data-q]");if(!b)return;
   campo.value=b.dataset.q;campo.dispatchEvent(new Event("input",{bubbles:true}));campo.focus({preventScroll:true});
  });
 });

 // ---------- Guía: preguntas frecuentes ----------
 guardia("faq",()=>{
  const metodo=$("gdMetodo"),indice=$("gdIndice");if(!metodo||typeof CATALOGO==="undefined")return;
  const f=n=>typeof fmtData==="function"?fmtData(n):Number(n).toLocaleString("es-CO");
  const MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const ultima=(CATALOGO.yearCoverage||[]).at(-1),mes=ultima?.monthsAvailable?.length?MESES[Math.max(...ultima.monthsAvailable)-1]:"";
  const PREGUNTAS=[
   ["¿De dónde salen los datos?",`Del SIEDCO, el sistema de información estadístico, delincuencial, contravencional y operativo de la Policía Nacional. La base que usa Indecol tiene ${f(CATALOGO.totalRecords)} registros que suman ${f(CATALOGO.totalCases)} casos.`],
   ["¿Más casos significa que un lugar es más peligroso?","No necesariamente. Un lugar con más habitantes suele sumar más casos, y donde se denuncia más también aparecen más. Para comparar lugares de distinto tamaño mira la tasa por cada 100.000 habitantes."],
   ["¿Qué es la tasa por 100.000 habitantes?","Es el promedio anual de casos dividido entre la población, multiplicado por 100.000. Sirve para comparar un municipio pequeño con una ciudad grande en igualdad de condiciones."],
   ["¿Por qué un año aparece como parcial?",ultima&&mes?`Porque la base de ${ultima.year} llega hasta ${mes} y todavía no tiene todos los meses. Compararlo con un año completo sería injusto, por eso se marca y se deja fuera de algunas comparaciones.`:"Porque todavía no tiene todos los meses y compararlo con un año completo sería injusto."],
   ["¿Todos los casos son delitos contra una persona?","No. El total incluye resultados de la Policía como capturas, incautaciones de armas y vehículos recuperados. Por eso conviene mirar el delito concreto y no solo el total."],
   ["¿Por qué mi municipio no aparece o sale en cero?","Puede que no tenga casos reportados en esos años o que sus registros no traigan el municipio. Los registros sin municipio suman en los totales, pero no en los listados de municipios."],
   ["¿Puedo descargar los datos?","Sí. En Tu zona está «Descargar datos nacionales en CSV»: puedes bajar todos los registros de un año o todo el periodo, sin resumir. El archivo completo es muy grande y no cabe en una sola hoja de Excel."],
   ["¿Qué pasa con mi ubicación?","«Usar mi ubicación» pide permiso a tu navegador y usa tus coordenadas solo en tu dispositivo, para saber en qué municipio estás. No se envían ni se guardan en ningún servidor de Indecol. Puedes negar el permiso y elegir el lugar en los filtros. Indecol no usa cookies de seguimiento. Si usas el chat, las preguntas que escribes se envían al servidor del chat: no escribas datos personales."],
   ["¿Qué licencia tienen los datos y el sitio?","Las cifras vienen de la Policía Nacional (SIEDCO) y pertenecen a esa fuente. Indecol las organiza con fines formativos: puedes consultarlas, citarlas y compartirlas mencionando a Indecol y a la Policía Nacional. No es un sitio oficial ni sirve como prueba legal."],
   ["¿Indecol recibe denuncias?","No. Si fuiste víctima o ves un delito, usa los canales oficiales de «Dónde denunciar». Si hay peligro inmediato, llama al 123."],
   ["¿Cada cuánto se actualizan los datos?","Cuando el equipo carga una nueva versión de la base. La fecha de la última carga y el mes hasta el que llegan los datos están en el inicio, en «Antes de explorar». La fuente puede corregir cifras anteriores."]
  ];
  const seccion=document.createElement("section");seccion.className="data-panel hd-ancla";seccion.id="gdFaq";
  seccion.innerHTML=`<h3>Preguntas frecuentes</h3><p>Las dudas más comunes de quienes usan Indecol por primera vez.</p><div class="ex-faq">${PREGUNTAS.map(([p,r])=>`<details><summary>${seguro(p)}</summary><p>${seguro(r)}</p></details>`).join("")}</div>`;
  metodo.before(seccion);
  if(indice)indice.insertAdjacentHTML("beforeend",'<button type="button" data-ir="gdFaq">Preguntas frecuentes</button>');
 });

 // ---------- Dashboard e Informe R: resumen en tres puntos ----------
 guardia("resumenes",()=>{
  if(typeof CATALOGO==="undefined")return;
  const f=n=>typeof fmtData==="function"?fmtData(n):Number(n).toLocaleString("es-CO");
  const bloque=(titulo,puntos)=>`<aside class="ex-resumen3" aria-label="${titulo}"><h3>${titulo}</h3><ol>${puntos.map(p=>`<li>${p}</li>`).join("")}</ol></aside>`;
  const informe=document.querySelector("#informe-r .rpubs-card");
  if(informe)informe.insertAdjacentHTML("beforebegin",bloque("En tres puntos",[
   `<strong>Qué es.</strong> Un análisis hecho en R sobre ${f(CATALOGO.totalCases)} casos del SIEDCO, de ${CATALOGO.years[0]} a ${CATALOGO.years.at(-1)}.`,
   "<strong>Qué incluye.</strong> Limpieza de los datos y análisis territorial, temático y temporal, con tablas y gráficos.",
   "<strong>Cómo leerlo.</strong> Abre el informe en RPubs (nueva pestaña) y, aquí abajo, mira los hallazgos clave calculados con los datos de Indecol."
  ]));
  const interruptor=$("dsw");
  if(interruptor)interruptor.insertAdjacentHTML("beforebegin",bloque("En tres puntos",[
   `<strong>Dos formas de verlo.</strong> El tablero de Power BI (necesita Internet) o el dashboard web, calculado con los ${f(CATALOGO.totalCases)} casos de Indecol.`,
   "<strong>Filtra.</strong> En el dashboard web cambia año, departamento, categoría o delito: las cifras y los gráficos se actualizan solos.",
   "<strong>Recuerda.</strong> Son casos reportados; sirven para ver tendencias y concentraciones, no para decir qué lugar es más seguro."
  ]));
 });

 // ---------- Grupo de trabajo: ficha del proyecto ----------
 guardia("ficha",()=>{
  const equipo=$("eq");if(!equipo||typeof CATALOGO==="undefined")return;
  const f=n=>typeof fmtData==="function"?fmtData(n):Number(n).toLocaleString("es-CO");
  equipo.insertAdjacentHTML("afterend",`<section class="data-panel ex-ficha-proyecto" aria-labelledby="exFichaTitulo">
   <h3 id="exFichaTitulo">Ficha del proyecto</h3>
   <dl>
    <div><dt>Proyecto</dt><dd>Indecol · Indicadores de delitos en Colombia</dd></div>
    <div><dt>Programa</dt><dd>Técnico en Programación para Analítica de Datos · SENA · TAD-13, ficha 3489367</dd></div>
    <div><dt>Objetivo</dt><dd>Que cualquier persona entienda qué delitos se reportan en Colombia, dónde y cuándo, sin procesar una base de millones de filas.</dd></div>
    <div><dt>Fuente de los datos</dt><dd>SIEDCO · Policía Nacional de Colombia · ${CATALOGO.years[0]}–${CATALOGO.years.at(-1)} · ${f(CATALOGO.totalRecords)} registros</dd></div>
    <div><dt>Otras fuentes</dt><dd>Proyecciones de población y Marco Geoestadístico Nacional del DANE</dd></div>
    <div><dt>Código</dt><dd><a href="https://github.com/indecolsena-alt/Indecol" target="_blank" rel="noopener noreferrer">github.com/indecolsena-alt/Indecol ↗</a></dd></div>
   </dl></section>`);
 });

 // ---------- teclado: saltar al contenido ----------
 guardia("saltar",()=>{
  document.querySelector(".ex-saltar")?.addEventListener("click",evento=>{
   evento.preventDefault();
   const pagina=document.querySelector(".pg.active")||document.querySelector("main")||document.body;
   pagina.setAttribute("tabindex","-1");pagina.focus({preventScroll:false});
  });
 });

 // ---------- app instalable: service worker (solo con https o localhost) ----------
 guardia("pwa",()=>{
  if(!("serviceWorker" in navigator)||!/^https?:$/.test(location.protocol))return;
  addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
 });

 // ---------- buscador general y lugares favoritos ----------
 guardia("buscador",()=>{
  const campo=$("exBuscarCampo"),salida=$("exBuscarResultados");if(!campo||!salida)return;
  const sn=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const SECCIONES=[["Inicio","#inicio","Portada y accesos"],["Análisis","#analisis","Compara años y departamentos"],["Tu zona","#tu-zona","Tu municipio en el mapa"],["Jóvenes","#jovenes","Riesgos, quiz y ayuda"],["Delitos","#delitos","Todos los delitos"],["Historia delictiva","#historia-delictiva","De 18 a 34 delitos"],["Dashboard","#dashboard","Tablero interactivo"],["Informe R","#informe-r","Informe estadístico"],["Guía","#guia","Metodología y dónde denunciar"],["Preguntas frecuentes","#gdFaq","Dudas comunes"],["Grupo de trabajo","#grupo-de-trabajo","El equipo del proyecto"]];
  const FAV="indecol_favoritos";
  const favoritos=()=>{try{const v=JSON.parse(leer(FAV,"[]"));return Array.isArray(v)?v:[]}catch(e){return[]}};
  const guardarFav=lista=>guardar(FAV,JSON.stringify(lista.slice(0,8)));
  function irALugar(depto,muni){
   location.hash="#tu-zona";
   const poner=(id,valor)=>{const sel=$(id);if(!sel||!valor||![...sel.options].some(o=>o.value===valor))return false;sel.value=valor;sel.dispatchEvent(new Event("change",{bubbles:true}));return true};
   setTimeout(()=>{poner("zoneRegion","__all__");poner("zoneDepartment",depto);setTimeout(()=>poner("zoneMunicipality",muni),250)},450);
  }
  function irA(destino){
   if(destino.startsWith("#gdFaq")){location.hash="#guia";setTimeout(()=>{const f=$("gdFaq");f&&f.scrollIntoView({behavior:"smooth",block:"start"})},500)}
   else location.hash=destino;
  }
  const item=(texto,detalle,datos)=>`<li><button type="button" ${datos}><strong>${seguro(texto)}</strong><small>${seguro(detalle)}</small></button></li>`;
  function pintar(){
   const q=sn(campo.value);let html="";
   if(!q){
    const favs=favoritos();
    html=favs.length?`<h4>Tus lugares guardados</h4><ul>${favs.map((f,i)=>`<li class="ex-fav"><button type="button" data-fav="${i}"><strong>${seguro(f.nombre)}</strong><small>${seguro(f.depto)}</small></button><button type="button" class="ex-fav-x" data-quitar="${i}" aria-label="Quitar ${seguro(f.nombre)} de guardados">×</button></li>`).join("")}</ul>`
     :`<p class="ex-buscar-vacio">Escribe el nombre de un municipio, un delito o una sección. En Tu zona puedes guardar tus lugares con la estrella.</p>`;
   }else{
    const secs=SECCIONES.filter(([n,,d])=>sn(n).includes(q)||sn(d).includes(q)).slice(0,4);
    const delitos=(typeof DELITOS_DATA!=="undefined"?DELITOS_DATA:[]).filter(d=>sn(d.name).includes(q)).slice(0,5);
    const munis=(typeof zonaMunicipios!=="undefined"?[...zonaMunicipios.entries()]:[]).filter(([,m])=>sn(m.name).includes(q)).sort((a,b)=>(sn(a[1].name).startsWith(q)?0:1)-(sn(b[1].name).startsWith(q)?0:1)||b[1].records-a[1].records).slice(0,6);
    if(munis.length)html+=`<h4>Municipios</h4><ul>${munis.map(([k,m])=>item(m.name,m.department,`data-muni="${seguro(k)}"`)).join("")}</ul>`;
    if(delitos.length)html+=`<h4>Delitos</h4><ul>${delitos.map(d=>item(d.name,d.category.name,`data-delito="${seguro(d.category.id)}/${seguro(d.id)}"`)).join("")}</ul>`;
    if(secs.length)html+=`<h4>Secciones</h4><ul>${secs.map(([n,h,d])=>item(n,d,`data-sec="${seguro(h)}"`)).join("")}</ul>`;
    if(!html)html=`<p class="ex-buscar-vacio">No encontramos «${seguro(campo.value)}». Prueba con otro nombre o revisa la ortografía.</p>`;
   }
   salida.innerHTML=html;
  }
  campo.addEventListener("input",pintar);
  document.querySelector(".ex-buscar")?.addEventListener("click",()=>setTimeout(()=>{if(!$("exPanelBuscar").hidden){campo.value="";pintar()}},0));
  salida.addEventListener("click",e=>{
   const b=e.target.closest("button");if(!b)return;
   if(b.dataset.quitar!==undefined){const l=favoritos();l.splice(Number(b.dataset.quitar),1);guardarFav(l);pintar();marcarEstrella();return}
   if(b.dataset.fav!==undefined){const f=favoritos()[Number(b.dataset.fav)];if(f){irALugar(f.d,f.m);document.querySelector(".ex-tab")?.click()}return}
   if(b.dataset.muni){const m=zonaMunicipios.get(b.dataset.muni);irALugar(departmentKey(m.department),b.dataset.muni);document.querySelector(".ex-tab")?.click();return}
   if(b.dataset.delito){location.hash="#delitos/"+b.dataset.delito;document.querySelector(".ex-tab")?.click();return}
   if(b.dataset.sec){irA(b.dataset.sec);document.querySelector(".ex-tab")?.click()}
  });
  campo.addEventListener("keydown",e=>{if(e.key==="Enter"){salida.querySelector("li button")?.click()}});

  // estrella en Tu zona: guardar el municipio elegido
  const acciones=document.querySelector(".ex-zona-acciones");
  let estrella=null;
  function lugarActual(){
   const m=$("zoneMunicipality"),d=$("zoneDepartment");if(!m||!d||m.value==="__all__"||!m.value)return null;
   const opcion=m.selectedOptions[0];return{d:d.value,m:m.value,nombre:(opcion?.textContent||"").split(" ·")[0],depto:d.selectedOptions[0]?.textContent||""};
  }
  function marcarEstrella(){
   if(!estrella)return;const l=lugarActual();
   estrella.hidden=!l;if(!l)return;
   const ya=favoritos().some(f=>f.m===l.m);
   estrella.setAttribute("aria-pressed",String(ya));estrella.firstElementChild.textContent=ya?"★":"☆";estrella.lastChild.textContent=ya?" Guardado":" Guardar este lugar";
  }
  if(acciones){
   estrella=document.createElement("button");estrella.type="button";estrella.className="ex-accion ex-estrella";estrella.hidden=true;
   estrella.innerHTML='<span aria-hidden="true">☆</span> Guardar este lugar';
   acciones.append(estrella);
   estrella.addEventListener("click",()=>{
    const l=lugarActual();if(!l)return;
    let lista=favoritos();
    if(lista.some(f=>f.m===l.m)){lista=lista.filter(f=>f.m!==l.m);avisar("Quitado de tus lugares")}
    else{lista.unshift(l);avisar("Guardado en tus lugares");}
    guardarFav(lista);marcarEstrella();
   });
   ["zoneMunicipality","zoneDepartment"].forEach(id=>$(id)?.addEventListener("change",()=>setTimeout(marcarEstrella,50)));
   $("resetZoneFilters")?.addEventListener("click",()=>setTimeout(marcarEstrella,50));
   setTimeout(marcarEstrella,600);
  }
 });
})();

// al imprimir o guardar en PDF: cifras y barras con su valor final (sin esperar la animación)
(()=>{
 const antes=()=>{
  document.querySelectorAll(".pg.active [data-count-value]").forEach(n=>{
   const v=Number(n.dataset.countValue);
   try{if(typeof animacionesNumero!=="undefined")animacionesNumero.set(n,{})}catch{}
   n.textContent=Number.isFinite(v)?(typeof fmtData==="function"?fmtData(v):v.toLocaleString("es-CO")):"N/D";
  });
  document.querySelectorAll(".pg.active .data-panel,.pg.active [data-animate]").forEach(b=>{
   try{if(typeof revelarAnalisis==="function"&&b.classList.contains("data-panel"))revelarAnalisis(b)}catch{}
   b.classList.add("data-revealed","visible","in-view");
  });
 };
 window.addEventListener("beforeprint",antes);
 try{matchMedia("print").addEventListener("change",e=>{if(e.matches)antes()})}catch{}
})();
