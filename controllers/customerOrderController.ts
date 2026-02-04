import { Request, Response } from 'express';
import { db } from '../config/db';
import * as fs from 'fs';
import * as path from 'path';
interface CustomerOrderItem {
  id_product: number;
  name: string;
  price: number;
  qty: number;
}

interface CustomerOrderPayload {
  id_customer: number;
  name: string;
  email: string;
  address: string;
  payment_type: string;
  items: CustomerOrderItem[];
}
const customerLocks = new Map<number, boolean>();

export const customerOrderController = {
  createCustomerOrder: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id_customer, name, email, address, payment_type, items } = req.body as CustomerOrderPayload;

      if (!id_customer || !name || !email || !address || !payment_type || !items) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: id_customer, name, email, address, payment_type, items'
        });
        return;
      }

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({
          success: false,
          message: 'Items must be a non-empty array'
        });
        return;
      }

      if (customerLocks.get(id_customer)) {
        res.status(429).json({
          success: false,
          message: 'Another order request from this customer is being processed. Please wait.'
        });
        return;
      }

      customerLocks.set(id_customer, true);

      try {
        await new Promise(resolve => setTimeout(resolve, 3000));

        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = String(now.getFullYear()).slice(-2);
        const dateString = `${day}${month}${year}`;

        const runningNumber = await db.getNextOrderRunningNumber(id_customer, dateString);
        const orderNumber = `ORDER-${id_customer}-${dateString}-${String(runningNumber).padStart(5, '0')}`;

        const total = items.reduce((sum, item) => sum + (item.price * item.qty), 0);

        const orderData = {
          no_order: orderNumber,
          id_customer,
          name,
          email,
          address,
          payment_type,
          items,
          total,
          status: 'Order Diterima',
          created_at: new Date().toISOString()
        };

        const databaseDir = path.join(process.cwd(), 'database', 'customerorder');
        const fileName = `${orderNumber}.json`;
        const filePath = path.join(databaseDir, fileName);

        let saveSuccess = false;
        let lastError: Error | null = null;
        const maxRetries = 3;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            if (!fs.existsSync(databaseDir)) {
              fs.mkdirSync(databaseDir, { recursive: true });
            }

            if (fs.existsSync(filePath)) {
              throw new Error(`Order file already exists: ${fileName}`);
            }

            fs.writeFileSync(filePath, JSON.stringify(orderData, null, 2));
            saveSuccess = true;
            break;
          } catch (error) {
            lastError = error instanceof Error ? error : new Error('Unknown error');
            
            if (attempt === maxRetries) {
              throw lastError;
            }

            await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 100));
          }
        }

        if (!saveSuccess) {
          throw lastError || new Error('Failed to save order after 3 retries');
        }

        res.status(201).json({
          success: true,
          message: 'Order berhasil diproses',
          result: {
            order_number: orderNumber,
            id_customer,
            name,
            email,
            address,
            payment_type,
            items,
            total,
            status: 'Order Diterima',
            created_at: orderData.created_at,
            file_location: `database/customerorder/${fileName}`
          }
        });

      } finally {
        customerLocks.delete(id_customer);
      }

    } catch (error) {
      const { id_customer } = req.body;
      if (id_customer) {
        customerLocks.delete(id_customer);
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Gagal memproses order',
        error: errorMessage
      });
    }
  },

  /**
   * GET ALL CUSTOMER ORDERS
   * Mengambil semua order dari file JSON di database/customerorder
   */
  getAllCustomerOrders: (req: Request, res: Response): void => {
    try {
      const databaseDir = path.join(process.cwd(), 'database', 'customerorder');

      if (!fs.existsSync(databaseDir)) {
        res.status(200).json({
          success: true,
          message: 'No orders found',
          data: []
        });
        return;
      }

      const files = fs.readdirSync(databaseDir).filter(file => file.endsWith('.json'));
      const orders = files.map(file => {
        const filePath = path.join(databaseDir, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(content);
      });

      res.status(200).json({
        success: true,
        message: 'Orders retrieved successfully',
        data: orders,
        total: orders.length
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Error retrieving orders',
        error: errorMessage
      });
    }
  },

  /**
   * GET CUSTOMER ORDERS BY CUSTOMER ID
   * Mengambil order berdasarkan id_customer
   */
  getCustomerOrdersByCustomerId: (req: Request, res: Response): void => {
    try {
      const { id_customer } = req.params;
      const customerId = parseInt(id_customer, 10);

      if (isNaN(customerId)) {
        res.status(400).json({
          success: false,
          message: 'Invalid customer ID'
        });
        return;
      }

      const databaseDir = path.join(process.cwd(), 'database', 'customerorder');

      if (!fs.existsSync(databaseDir)) {
        res.status(200).json({
          success: true,
          message: 'No orders found for this customer',
          data: []
        });
        return;
      }

      const files = fs.readdirSync(databaseDir).filter(file => file.endsWith('.json'));
      const orders = files
        .map(file => {
          const filePath = path.join(databaseDir, file);
          const content = fs.readFileSync(filePath, 'utf-8');
          return JSON.parse(content);
        })
        .filter(order => order.id_customer === customerId);

      res.status(200).json({
        success: true,
        message: 'Customer orders retrieved successfully',
        data: orders,
        total: orders.length
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Error retrieving customer orders',
        error: errorMessage
      });
    }
  },

  /**
   * GET CUSTOMER ORDER BY ORDER NUMBER
   * Mengambil order detail berdasarkan nomor order
   */
  getCustomerOrderByOrderNumber: (req: Request, res: Response): void => {
    try {
      const { order_number } = req.params;

      const databaseDir = path.join(process.cwd(), 'database', 'customerorder');
      const filePath = path.join(databaseDir, `${order_number}.json`);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          message: 'Order not found'
        });
        return;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      const order = JSON.parse(content);

      res.status(200).json({
        success: true,
        message: 'Order retrieved successfully',
        data: order
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Error retrieving order',
        error: errorMessage
      });
    }
  },

  /**
   * UPDATE CUSTOMER ORDER STATUS
   * Update status order berdasarkan nomor order
   */
  updateCustomerOrderStatus: (req: Request, res: Response): void => {
    try {
      const { order_number } = req.params;
      const { status } = req.body;

      if (!status) {
        res.status(400).json({
          success: false,
          message: 'Status field is required'
        });
        return;
      }

      const databaseDir = path.join(process.cwd(), 'database', 'customerorder');
      const filePath = path.join(databaseDir, `${order_number}.json`);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          message: 'Order not found'
        });
        return;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      const order = JSON.parse(content);

      order.status = status;
      order.updated_at = new Date().toISOString();

      fs.writeFileSync(filePath, JSON.stringify(order, null, 2));

      res.status(200).json({
        success: true,
        message: 'Order status updated successfully',
        data: order
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Error updating order status',
        error: errorMessage
      });
    }
  },

  /**
   * DELETE CUSTOMER ORDER
   * Hapus order berdasarkan nomor order
   */
  deleteCustomerOrder: (req: Request, res: Response): void => {
    try {
      const { order_number } = req.params;

      const databaseDir = path.join(process.cwd(), 'database', 'customerorder');
      const filePath = path.join(databaseDir, `${order_number}.json`);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          message: 'Order not found'
        });
        return;
      }

      fs.unlinkSync(filePath);

      res.status(200).json({
        success: true,
        message: 'Order deleted successfully',
        data: { order_number }
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      res.status(500).json({
        success: false,
        message: 'Error deleting order',
        error: errorMessage
      });
    }
  }
};
