import { Router } from 'express';
import { customerOrderController } from '../controllers/customerOrderController';

const router = Router();

router.post('/customer-orders', customerOrderController.createCustomerOrder);
router.get('/customer-orders', customerOrderController.getAllCustomerOrders);
router.get('/customer-orders/customer/:id_customer', customerOrderController.getCustomerOrdersByCustomerId);
router.get('/customer-orders/:order_number', customerOrderController.getCustomerOrderByOrderNumber);
router.put('/customer-orders/:order_number/status', customerOrderController.updateCustomerOrderStatus);
router.delete('/customer-orders/:order_number', customerOrderController.deleteCustomerOrder);

export default router;
