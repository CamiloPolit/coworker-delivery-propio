import type { Estado, EstadoReparto, Idioma, MotivoRechazo } from "@/lib/tipos";

const es = {
  // Navegación
  comensal: "Comensal", caja: "Caja", cocina: "Cocina", repartidor: "Repartidor", despachos: "Despachos", volverCaja: "Volver a caja", demo: "Demo en vivo",
  cargando: "Cargando…", sinConexion: "Sin conexión con el servidor. Reintentando…",
  // Carta y checkout
  pideDirecto: "Pide directo al restaurante", agregar: "Agregar", quitarUno: "Quitar uno", agregarUno: "Agregar uno",
  tuPedido: "Tu pedido", verPedido: "Ver pedido", volverCarta: "Volver a la carta",
  despacho: "Despacho", retiro: "Retiro en local", nombre: "Nombre", telefono: "Celular", calle: "Calle y número",
  detalle: "Depto, piso u oficina (opcional)", comuna: "Comuna", nota: "Nota para el restaurante (opcional)",
  faltaNumero: "Elígela y agrega el número", numeroSinConfirmar: "El mapa no tiene este número. Revisa que esté bien.",
  sinSugerencias: "No encontramos esa dirección en nuestra zona de despacho.",
  buscadorCaido: "La búsqueda no está disponible ahora. Escribe la dirección a mano.",
  direccion: "Dirección", cambiar: "Cambiar", zonaDespacho: "Despachamos en", escribirAMano: "Escribirla a mano",
  buscarDireccion: "Buscar la dirección", eligeComuna: "Elige una comuna",
  cotizar: "Calcular envío", cotizando: "Calculando…", retiraEn: "Retiras en",
  subtotal: "Productos", envio: "Envío", total: "Total", porCalcular: "Por calcular", irAPagar: "Ir a pagar",
  envioPor: "Cotizado por Uber Direct", envioSimulado: "Tarifa simulada",
  // Pago
  pasarela: "Pasarela de prueba", pasarelaAviso: "Simula a TUU. No se cobra dinero ni se piden datos de tarjeta.",
  aPagar: "Total a pagar", aprobar: "Aprobar pago", rechazarPago: "Simular pago rechazado",
  yaPagado: "Este pedido ya está pagado.", verEstado: "Ver cómo va",
  // Seguimiento
  pedido: "Pedido", seguirMapa: "Seguir al repartidor", reintentarPago: "Reintentar pago", pedirOtraVez: "Hacer otro pedido",
  repartoDemorado: "Todavía no hay repartidor. El restaurante sigue buscando y te llamará si no aparece.",
  boleta: "Boleta", boletaPendiente: "Boleta pendiente", reembolso: "Reembolso", reembolsoPendiente: "Reembolso pendiente",
  // Operación
  porAtender: "Por atender", enCurso: "En curso", terminados: "Terminados", nada: "Nada por aquí",
  nadaPorAtender: "Todo al día. Los pedidos pagados aparecen aquí solos.", modalidad: "Modalidad", todos: "Todos", retiroCorto: "Retiro",
  buscarPedido: "Número, nombre, celular o dirección", sinResultados: "Ningún pedido coincide.", volverLista: "Volver a la lista",
  aceptar: "Aceptar", rechazar: "Rechazar", motivo: "¿Por qué? Se reembolsará el total.", cancelar: "Volver",
  entregarEnLocal: "Entregado al comensal", reintentarReparto: "Pedir repartidor de nuevo",
  nuevos: "Nuevos", preparando: "Preparando", esperandoSalir: "Listos, esperando salir", buscarNumero: "Buscar número de pedido", empezar: "Empezar", marcarListo: "Listo",
  noPreparar: "Cancelado, no preparar", entendido: "Entendido",
  costoReparto: "Costo del reparto", cobrado: "Cobrado al comensal", contactarUber: "Uber no pudo entregar. Llama al comensal: puedes reembolsarle todo, o entregarle el pedido en el local y devolverle el envío.",
  llamarSinReparto: "Llama al comensal antes de cambiarlo a retiro. Se le devuelve el envío.", pasarARetiro: "Pasar a retiro", cancelarPedido: "Cancelar y reembolsar",
  confirmarCancelar: "¿Cancelar el pedido? Se devolverá el total.", confirmarSi: "Sí, cancelar",
  notaCredito: "Nota de crédito", notaCreditoPendiente: "Nota de crédito pendiente", reintentarTramite: "Reintentar",
  ultimosDespachos: "Últimos despachos", verDetalle: "Ver detalle del pedido", cerrar: "Cerrar", verEnUber: "Ver seguimiento de Uber", porRetirar: "Por retirar", enRuta: "En ruta", simularRetiro: "Simular retiro", simularEntrega: "Simular entrega",
  modoUber: "Despachos con Uber en modo de prueba: un repartidor automático retira y entrega solo.", modoSimulado: "Reparto simulado: avanza cada entrega con los botones.",
  retirarEn: "Retirar en", entregarEn: "Entregar en", sinRepartos: "Cuando cocina marca un despacho como listo, aparece aquí.",
};

export type Clave = keyof typeof es;

const zh: Record<Clave, string> = {
  comensal: "顾客", caja: "收银台", cocina: "厨房", repartidor: "骑手", despachos: "外送订单", volverCaja: "返回收银台", demo: "实时演示",
  cargando: "加载中…", sinConexion: "无法连接服务器，正在重试…",
  pideDirecto: "直接向餐厅下单", agregar: "加入", quitarUno: "减少一份", agregarUno: "增加一份",
  tuPedido: "您的订单", verPedido: "查看订单", volverCarta: "返回菜单",
  despacho: "外送", retiro: "到店自取", nombre: "姓名", telefono: "手机", calle: "街道和门牌号",
  detalle: "公寓、楼层或办公室（选填）", comuna: "区", nota: "给餐厅的备注（选填）",
  faltaNumero: "选择后请补充门牌号", numeroSinConfirmar: "地图上没有此门牌号，请确认无误。",
  sinSugerencias: "在配送范围内未找到该地址。",
  buscadorCaido: "暂时无法搜索，请手动填写地址。",
  direccion: "地址", cambiar: "更改", zonaDespacho: "配送范围", escribirAMano: "手动填写",
  buscarDireccion: "搜索地址", eligeComuna: "请选择区",
  cotizar: "计算配送费", cotizando: "计算中…", retiraEn: "自取地址",
  subtotal: "菜品", envio: "配送费", total: "合计", porCalcular: "待计算", irAPagar: "去支付",
  envioPor: "由 Uber Direct 报价", envioSimulado: "模拟运费",
  pasarela: "测试支付网关", pasarelaAviso: "模拟 TUU。不会扣款，也不会索取银行卡信息。",
  aPagar: "应付金额", aprobar: "批准付款", rechazarPago: "模拟付款失败",
  yaPagado: "此订单已付款。", verEstado: "查看进度",
  pedido: "订单", seguirMapa: "追踪骑手", reintentarPago: "重新支付", pedirOtraVez: "再下一单",
  repartoDemorado: "暂时没有骑手。餐厅仍在寻找，如果找不到会致电给您。",
  boleta: "收据", boletaPendiente: "收据待开具", reembolso: "退款", reembolsoPendiente: "退款处理中",
  porAtender: "待处理", enCurso: "进行中", terminados: "已结束", nada: "暂无",
  nadaPorAtender: "全部处理完毕。已付款的订单会自动显示在这里。", modalidad: "取餐方式", todos: "全部", retiroCorto: "自取",
  buscarPedido: "订单号、姓名、手机或地址", sinResultados: "没有匹配的订单。", volverLista: "返回列表",
  aceptar: "接单", rechazar: "拒单", motivo: "拒单原因？将全额退款。", cancelar: "返回",
  entregarEnLocal: "已交给顾客", reintentarReparto: "重新呼叫骑手",
  nuevos: "新订单", preparando: "制作中", esperandoSalir: "已完成，待取走", buscarNumero: "搜索订单号", empezar: "开始制作", marcarListo: "完成",
  noPreparar: "已取消，请勿制作", entendido: "知道了",
  costoReparto: "配送成本", cobrado: "向顾客收取", contactarUber: "Uber 未能送达。请致电顾客：可以全额退款，或让顾客到店取餐并退还配送费。",
  llamarSinReparto: "改为自取前请先致电顾客。配送费将退还。", pasarARetiro: "改为自取", cancelarPedido: "取消并退款",
  confirmarCancelar: "确定取消订单？将全额退款。", confirmarSi: "确定取消",
  notaCredito: "贷记单", notaCreditoPendiente: "贷记单待开具", reintentarTramite: "重试",
  ultimosDespachos: "最近配送", verDetalle: "查看订单详情", cerrar: "关闭", verEnUber: "查看 Uber 追踪", porRetirar: "待取餐", enRuta: "配送中", simularRetiro: "模拟取餐", simularEntrega: "模拟送达",
  modoUber: "Uber 配送（测试模式）：自动骑手会自行取餐和送达。", modoSimulado: "模拟配送：用按钮推进每一单。",
  retirarEn: "取餐地址", entregarEn: "送餐地址", sinRepartos: "厨房完成外送订单后会显示在这里。",
};

export const TEXTOS: Record<Idioma, Record<Clave, string>> = { es, zh };

export const ESTADOS: Record<Idioma, Record<Estado, string>> = {
  es: {
    pendiente_pago: "Esperando el pago", pago_fallido: "El pago fue rechazado", pagado: "Pagado, por confirmar",
    rechazado: "Rechazado por el restaurante", aceptado: "Aceptado", en_preparacion: "En preparación", listo: "Listo",
    en_camino: "En camino", entregado: "Entregado", entrega_fallida: "No se pudo entregar",
    cancelado: "Pedido cancelado",
  },
  zh: {
    pendiente_pago: "等待付款", pago_fallido: "付款失败", pagado: "已付款，待确认", rechazado: "餐厅已拒单", aceptado: "已接单",
    en_preparacion: "制作中", listo: "已完成", en_camino: "配送中", entregado: "已送达", entrega_fallida: "未能送达", cancelado: "订单已取消",
  },
};

export const REPARTO: Record<Idioma, Record<EstadoReparto, string>> = {
  es: {
    solicitando: "Pidiendo repartidor", buscando: "Buscando repartidor", hacia_restaurante: "Repartidor en camino al local",
    retirado: "Pedido retirado", entregado: "Entregado", cancelado: "Reparto cancelado", error: "No se pudo pedir el repartidor",
  },
  zh: {
    solicitando: "正在呼叫骑手", buscando: "正在寻找骑手", hacia_restaurante: "骑手正前往餐厅", retirado: "已取餐",
    entregado: "已送达", cancelado: "配送已取消", error: "呼叫骑手失败",
  },
};

export const MOTIVOS: Record<Idioma, Record<MotivoRechazo, string>> = {
  es: { sin_producto: "Falta un producto", cocina_saturada: "Cocina saturada", cerrando: "Estamos cerrando" },
  zh: { sin_producto: "菜品售罄", cocina_saturada: "厨房太忙", cerrando: "即将打烊" },
};

const ERRORES: Record<Idioma, Record<string, string>> = {
  es: {
    no_encontrado: "No lo encontramos.", datos_invalidos: "Revisa los datos ingresados.", carrito_vacio: "Agrega al menos un producto.",
    telefono_invalido: "Ingresa un celular chileno, por ejemplo 9 1234 5678.",
    cotizacion_vencida: "La tarifa de envío venció. Calcúlala de nuevo.",
    despacho_no_disponible: "No pudimos cotizar el envío a esa dirección. Revísala o elige retiro.",
    elige_direccion: "Elige una dirección de la lista o escríbela a mano.",
    sin_repartidores: "Uber no tiene repartidores disponibles en esa zona ahora. Intenta en unos minutos o elige retiro.",
    transicion_invalida: "El pedido ya cambió de estado.", interno: "Algo falló. Inténtalo de nuevo.",
  },
  zh: {
    no_encontrado: "未找到。", datos_invalidos: "请检查填写的信息。", carrito_vacio: "请至少选择一道菜。",
    telefono_invalido: "请输入智利手机号，例如 9 1234 5678。", cotizacion_vencida: "配送报价已过期，请重新计算。",
    despacho_no_disponible: "无法为该地址报价，请检查地址或选择自取。",
    elige_direccion: "请从列表中选择地址，或手动填写。",
    sin_repartidores: "该区域目前没有可用骑手，请稍后再试或选择自取。",
    transicion_invalida: "订单状态已更新。", interno: "出错了，请重试。",
  },
};

export const textoError = (idioma: Idioma, codigo: string) => ERRORES[idioma][codigo] ?? ERRORES[idioma].interno;
