# Delivery propio

Canal de venta directa de un restaurante que usa CoWorker: sus clientes piden y pagan en la página del restaurante, y el pedido entra a la misma operación del local.

## Actores

**Restaurante**:
El negocio que vende por su propio canal y es dueño de una **Carta** y de sus **Pedidos**.
_Avoid_: Local, tienda, comercio

**Comensal**:
La persona que hace un **Pedido** en la página del **Restaurante**.
_Avoid_: Cliente, usuario, comprador

**Caja**:
El puesto del **Restaurante** que decide si acepta o rechaza cada **Pedido** pagado.
_Avoid_: Cajero, administrador, POS

**Cocina**:
El puesto del **Restaurante** que prepara los **Pedidos** aceptados.
_Avoid_: Chef, KDS

**Repartidor**:
La persona de un servicio externo de reparto que lleva un **Pedido** al **Comensal**; no trabaja para el **Restaurante**.
_Avoid_: Driver, courier, delivery

## Venta

**Carta**:
El conjunto de productos que un **Restaurante** ofrece, con sus nombres en español y chino.
_Avoid_: Menú, catálogo

**Pedido**:
Lo que un **Comensal** solicita a un **Restaurante** en una sola compra, con modalidad **Despacho** o **Retiro**.
_Avoid_: Orden, compra, comanda

**Rechazo**:
La decisión de **Caja** de no tomar un **Pedido** ya pagado, que da origen a un **Reembolso**.
_Avoid_: Anulación

**Cancelación**:
El cierre de un **Pedido** ya aceptado que no se pudo preparar o entregar. Da origen a un **Reembolso** y, si ya había **Boleta**, a una **Nota de crédito**.
_Avoid_: Rechazo, anulación

**Reembolso**:
La devolución al **Comensal** de lo que pagó: el total si el **Pedido** no siguió, o solo el envío si un **Despacho** terminó en **Retiro**.
_Avoid_: Reversa, contracargo

## Entrega

**Despacho**:
La modalidad en que un **Repartidor** lleva el **Pedido** a la dirección del **Comensal**.
_Avoid_: Delivery, envío

**Retiro**:
La modalidad en que el **Comensal** busca su **Pedido** en el **Restaurante**.
_Avoid_: Pickup, para llevar

**Cotización**:
La tarifa que el servicio de reparto ofrece por un **Despacho** a una dirección, válida por tiempo limitado.
_Avoid_: Presupuesto, estimación

**Boleta**:
El documento tributario que el **Restaurante** emite cuando **Caja** acepta un **Pedido**. Es distinto del comprobante de pago.
_Avoid_: Voucher, recibo

**Nota de crédito**:
El documento tributario que corrige una **Boleta** ya emitida cuando hay un **Reembolso**.
_Avoid_: Anulación de boleta
