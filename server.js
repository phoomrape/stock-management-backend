const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 5001;
const MONGO_URI = 'mongodb://localhost:27017/stock_store';
const JWT_SECRET = 'your_jwt_secret_key_here'; // In production, use environment variable

// Middleware
app.use(cors({
  origin: [
    'http://localhost:5001',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://localhost:8081',
    'http://localhost:8082',
    'http://localhost:19006'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());

// Log all requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url} - ${new Date().toISOString()}`);
  next();
});

// MongoDB Connection
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('เชื่อมต่อ MongoDB สำเร็จ');
  })
  .catch((error) => {
    console.error('เชื่อมต่อ MongoDB ไม่สำเร็จ:', error);
  });

// Category Schema
const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  description: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

// เพิ่ม virtual field สำหรับ id
categorySchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// ตั้งค่าให้ส่ง virtual fields ในการแปลงเป็น JSON
categorySchema.set('toJSON', {
  virtuals: true
});

const Category = mongoose.model('Category', categorySchema);

// User Schema
const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['admin', 'manager', 'staff'],
    default: 'staff'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// เพิ่ม virtual field สำหรับ id
userSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// ตั้งค่าให้ส่ง virtual fields ในการแปลงเป็น JSON และไม่ส่ง password
userSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret.password;
    return ret;
  }
});

// Hash password ก่อนบันทึก
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// เปรียบเทียบ password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);

// Product Schema
const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  stock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  sku: {
    type: String,
    required: true,
    unique: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'discontinued'],
    default: 'active'
  }
}, {
  timestamps: true
});

// เพิ่ม virtual field สำหรับ id
productSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// ตั้งค่าให้ส่ง virtual fields ในการแปลงเป็น JSON
productSchema.set('toJSON', {
  virtuals: true
});

const Product = mongoose.model('Product', productSchema);

// Order Schema
const orderSchema = new mongoose.Schema({
  orderNumber: {
    type: String,
    required: true,
    unique: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  products: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    price: {
      type: Number,
      required: true
    }
  }],
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  orderDate: {
    type: Date,
    default: Date.now
  },
  deliveryAddress: {
    street: String,
    city: String,
    province: String,
    postalCode: String
  },
  notes: String
}, {
  timestamps: true
});

// เพิ่ม virtual field สำหรับ id
orderSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// ตั้งค่าให้ส่ง virtual fields ในการแปลงเป็น JSON
orderSchema.set('toJSON', {
  virtuals: true
});

const Order = mongoose.model('Order', orderSchema);

// Activity Log Schema
const activityLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['create', 'update', 'delete', 'login', 'logout']
  },
  entityType: {
    type: String,
    required: true,
    enum: ['product', 'category', 'user', 'order']
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  entityName: {
    type: String,
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  userName: {
    type: String,
    required: true
  },
  oldValues: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  newValues: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  details: {
    type: String,
    default: ''
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// เพิ่ม index สำหรับการ query ที่เร็วขึ้น
activityLogSchema.index({ entityType: 1, entityId: 1 });
activityLogSchema.index({ user: 1 });
activityLogSchema.index({ timestamp: -1 });
activityLogSchema.index({ action: 1 });

// เพิ่ม virtual field สำหรับ id
activityLogSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

// ตั้งค่าให้ส่ง virtual fields ในการแปลงเป็น JSON
activityLogSchema.set('toJSON', {
  virtuals: true
});

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

// JWT Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'ไม่พบ Access Token' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Token ไม่ถูกต้องหรือหมดอายุ' });
    }
    req.user = user;
    next();
  });
};

// Role-based authorization middleware
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'ไม่มีสิทธิ์เข้าถึง' });
    }
    next();
  };
};

// Routes

// ===== AUTHENTICATION ROUTES =====

// POST - ลงทะเบียนผู้ใช้ใหม่
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
    }

    // ตรวจสอบว่ามี username หรือ email อยู่แล้วหรือไม่
    const existingUser = await User.findOne({ 
      $or: [{ username }, { email }] 
    });
    
    if (existingUser) {
      return res.status(400).json({ message: 'ชื่อผู้ใช้หรืออีเมลนี้มีอยู่แล้ว' });
    }

    const newUser = new User({
      username,
      email,
      password,
      role: role || 'staff'
    });

    const savedUser = await newUser.save();
    
    // สร้าง JWT token
    const token = jwt.sign(
      { 
        id: savedUser._id, 
        username: savedUser.username, 
        role: savedUser.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'ลงทะเบียนสำเร็จ',
      token,
      user: savedUser
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการลงทะเบียน', error: error.message });
  }
});

// POST - เข้าสู่ระบบ
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    }

    // ค้นหาผู้ใช้ (รองรับทั้ง username และ email)
    const user = await User.findOne({
      $or: [{ username }, { email: username }],
      isActive: true
    }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    // สร้าง JWT token
    const token = jwt.sign(
      { 
        id: user._id, 
        username: user.username, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // บันทึก activity log สำหรับการเข้าสู่ระบบ
    await logActivity(
      'login',
      'user',
      user._id,
      user.username,
      user._id,
      user.username,
      null,
      { loginTime: new Date(), role: user.role },
      `ผู้ใช้ ${user.username} เข้าสู่ระบบ`
    );

    res.json({
      message: 'เข้าสู่ระบบสำเร็จ',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ', error: error.message });
  }
});

// GET - ตรวจสอบสถานะการเข้าสู่ระบบ
app.get('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || !user.isActive) {
      return res.status(404).json({ message: 'ไม่พบผู้ใช้' });
    }
    res.json({ user });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาด', error: error.message });
  }
});

// POST - ออกจากระบบ
app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'ไม่พบผู้ใช้' });
    }

    // บันทึก activity log สำหรับการออกจากระบบ
    await logActivity(
      'logout',
      'user',
      user._id,
      user.username,
      req.user.id,
      req.user.username,
      null,
      { logoutTime: new Date() },
      `ผู้ใช้ ${user.username} ออกจากระบบ`
    );

    res.json({
      message: 'ออกจากระบบสำเร็จ',
      success: true
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการออกจากระบบ', error: error.message });
  }
});

// POST - เพิ่มข้อมูลผู้ใช้ตัวอย่าง
app.post('/api/auth/seed', async (req, res) => {
  try {
    const sampleUsers = [
      {
        username: 'admin',
        email: 'admin@stockstore.com',
        password: 'admin123',
        role: 'admin'
      },
      {
        username: 'manager',
        email: 'manager@stockstore.com',
        password: 'manager123',
        role: 'manager'
      },
      {
        username: 'staff',
        email: 'staff@stockstore.com',
        password: 'staff123',
        role: 'staff'
      }
    ];

    // IMPORTANT: hash passwords before inserting because insertMany doesn't run pre('save') hooks
    const hashedUsers = await Promise.all(
      sampleUsers.map(async (u) => ({
        ...u,
        password: await bcrypt.hash(u.password, 12)
      }))
    );

    await User.deleteMany({});
    const createdUsers = await User.insertMany(hashedUsers);
    
    res.status(201).json({
      message: 'เพิ่มข้อมูลผู้ใช้ตัวอย่างเรียบร้อยแล้ว',
      users: createdUsers
    });
  } catch (error) {
    console.error('Error seeding users:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเพิ่มข้อมูลตัวอย่าง', error: error.message });
  }
});

// ===== CATEGORY ROUTES =====

// Route สำหรับเพิ่มข้อมูลตัวอย่าง (ต้องมาก่อน /:id)
app.post('/api/categories/seed', async (req, res) => {
  try {
    const sampleCategories = [
      {
        name: "เสื้อผ้า",
        description: "สินค้าเกี่ยวกับเครื่องแต่งกาย"
      },
      {
        name: "อิเล็กทรอนิกส์",
        description: "สินค้าเครื่องใช้ไฟฟ้าและอุปกรณ์อิเล็กทรอนิกส์"
      },
      {
        name: "เครื่องดื่ม",
        description: "น้ำดื่มและเครื่องดื่มต่างๆ"
      }
    ];

    // ลบข้อมูลเก่าออกก่อน (ถ้ามี)
    await Category.deleteMany({});
    
    // เพิ่มข้อมูลตัวอย่าง
    const createdCategories = await Category.insertMany(sampleCategories);
    
    res.status(201).json({
      message: 'เพิ่มข้อมูลตัวอย่างเรียบร้อยแล้ว',
      categories: createdCategories
    });
  } catch (error) {
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเพิ่มข้อมูลตัวอย่าง', error: error.message });
  }
});

// GET - ดึงข้อมูลหมวดหมู่ทั้งหมด
app.get('/api/categories', authenticateToken, async (req, res) => {
  try {
    const { search } = req.query;
    let filter = {};
    
    if (search) {
      filter = {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } }
        ]
      };
    }
    
    const categories = await Category.find(filter);
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูล', error: error.message });
  }
});

// GET - ดึงข้อมูลหมวดหมู่ตาม ID
app.get('/api/categories/:id', authenticateToken, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'ไม่พบหมวดหมู่ที่ต้องการ' });
    }
    res.json(category);
  } catch (error) {
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูล', error: error.message });
  }
});

// POST - เพิ่มหมวดหมู่ใหม่
app.post('/api/categories', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ message: 'กรุณากรอกชื่อและคำอธิบายหมวดหมู่' });
    }

    const newCategory = new Category({
      name,
      description
    });

    const savedCategory = await newCategory.save();
    
    // บันทึก activity log
    await logActivity(
      'create',
      'category',
      savedCategory._id,
      savedCategory.name,
      req.user.id,
      req.user.username,
      null,
      { name, description },
      `เพิ่มหมวดหมู่ใหม่: ${name}`
    );
    
    res.status(201).json(savedCategory);
  } catch (error) {
    if (error.code === 11000) {
      res.status(400).json({ message: 'ชื่อหมวดหมู่นี้มีอยู่แล้ว' });
    } else {
      res.status(500).json({ message: 'เกิดข้อผิดพลาดในการสร้างหมวดหมู่', error: error.message });
    }
  }
});

// PUT - อัปเดตหมวดหมู่
app.put('/api/categories/:id', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ message: 'กรุณากรอกชื่อและคำอธิบายหมวดหมู่' });
    }

    // ดึงข้อมูลเดิมก่อนอัพเดต
    const oldCategory = await Category.findById(req.params.id);
    if (!oldCategory) {
      return res.status(404).json({ message: 'ไม่พบหมวดหมู่ที่ต้องการอัปเดต' });
    }

    const updatedCategory = await Category.findByIdAndUpdate(
      req.params.id,
      { name, description },
      { new: true, runValidators: true }
    );

    // บันทึก activity log
    await logActivity(
      'update',
      'category',
      updatedCategory._id,
      updatedCategory.name,
      req.user.id,
      req.user.username,
      { name: oldCategory.name, description: oldCategory.description },
      { name, description },
      `อัพเดทหมวดหมู่: ${oldCategory.name} -> ${name}`
    );

    res.json(updatedCategory);
  } catch (error) {
    if (error.code === 11000) {
      res.status(400).json({ message: 'ชื่อหมวดหมู่นี้มีอยู่แล้ว' });
    } else {
      res.status(500).json({ message: 'เกิดข้อผิดพลาดในการอัปเดตหมวดหมู่', error: error.message });
    }
  }
});

// DELETE - ลบหมวดหมู่
app.delete('/api/categories/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const categoryId = req.params.id;
    
    // ค้นหาหมวดหมู่ก่อนลบ
    const categoryToDelete = await Category.findOne({ _id: categoryId });
    
    if (!categoryToDelete) {
      return res.status(404).json({ 
        message: 'ไม่พบหมวดหมู่ที่ต้องการลบ',
        success: false,
        id: categoryId
      });
    }

    // ลบหมวดหมู่โดยใช้ deleteOne
    const deleteResult = await Category.deleteOne({ _id: categoryId });
    
    if (deleteResult.deletedCount === 1) {
      // บันทึก activity log
      await logActivity(
        'delete',
        'category',
        categoryToDelete._id,
        categoryToDelete.name,
        req.user.id,
        req.user.username,
        { name: categoryToDelete.name, description: categoryToDelete.description },
        null,
        `ลบหมวดหมู่: ${categoryToDelete.name}`
      );
      
      res.json({ 
        message: 'ลบหมวดหมู่เรียบร้อยแล้ว', 
        success: true,
        deletedCategory: {
          id: categoryToDelete._id,
          name: categoryToDelete.name,
          description: categoryToDelete.description
        }
      });
    } else {
      res.status(500).json({ 
        message: 'เกิดข้อผิดพลาดในการลบหมวดหมู่',
        success: false,
        deleteResult: deleteResult
      });
    }
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ 
      message: 'เกิดข้อผิดพลาดในการลบหมวดหมู่', 
      success: false,
      error: error.message,
      id: req.params.id
    });
  }
});

// ===== PRODUCT API ENDPOINTS =====

// GET - ดึงข้อมูลสินค้าทั้งหมด (พร้อม populate category)
app.get('/api/products', authenticateToken, async (req, res) => {
  try {
    const { category, minPrice, maxPrice, keyword, status } = req.query;
    
    // สร้าง filter object
    let filter = {};
    
    if (category) {
      filter.category = category;
    }
    
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }
    
    if (keyword) {
      filter.$or = [
        { name: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
        { sku: { $regex: keyword, $options: 'i' } }
      ];
    }
    
    if (status) {
      filter.status = status;
    }
    
    const products = await Product.find(filter).populate('category');
    res.json(products);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสินค้า', error: error.message });
  }
});

// GET - ดึงข้อมูลสินค้าตาม ID
app.get('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category');
    if (!product) {
      return res.status(404).json({ message: 'ไม่พบสินค้า' });
    }
    res.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสินค้า', error: error.message });
  }
});

// POST - เพิ่มสินค้าใหม่
app.post('/api/products', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { name, description, price, category, stock, sku, status } = req.body;
    
    // ตรวจสอบว่า category มีอยู่จริง
    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      return res.status(400).json({ message: 'ไม่พบหมวดหมู่ที่ระบุ' });
    }
    
    const newProduct = new Product({
      name,
      description,
      price,
      category,
      stock: stock || 0,
      sku,
      status: status || 'active'
    });
    
    const savedProduct = await newProduct.save();
    const populatedProduct = await Product.findById(savedProduct._id).populate('category');
    
    // บันทึก activity log
    await logActivity(
      'create',
      'product',
      savedProduct._id,
      savedProduct.name,
      req.user.id,
      req.user.username,
      null,
      { name, description, price, category: categoryExists.name, stock, sku, status },
      `เพิ่มสินค้าใหม่: ${name} (SKU: ${sku})`
    );
    
    res.status(201).json({
      message: 'เพิ่มสินค้าเรียบร้อยแล้ว',
      product: populatedProduct
    });
  } catch (error) {
    console.error('Error creating product:', error);
    if (error.code === 11000) {
      return res.status(400).json({ message: 'SKU นี้มีอยู่แล้ว' });
    }
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเพิ่มสินค้า', error: error.message });
  }
});

// PUT - อัปเดตสินค้า
app.put('/api/products/:id', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { name, description, price, category, stock, sku, status } = req.body;
    
    // ดึงข้อมูลเดิมก่อนอัพเดต
    const oldProduct = await Product.findById(req.params.id).populate('category');
    if (!oldProduct) {
      return res.status(404).json({ message: 'ไม่พบสินค้าที่ต้องการอัปเดต' });
    }
    
    // ตรวจสอบว่า category มีอยู่จริง
    if (category) {
      const categoryExists = await Category.findById(category);
      if (!categoryExists) {
        return res.status(400).json({ message: 'ไม่พบหมวดหมู่ที่ระบุ' });
      }
    }
    
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { name, description, price, category, stock, sku, status },
      { new: true }
    ).populate('category');
    
    // บันทึก activity log
    const oldValues = {
      name: oldProduct.name,
      description: oldProduct.description,
      price: oldProduct.price,
      category: oldProduct.category.name,
      stock: oldProduct.stock,
      sku: oldProduct.sku,
      status: oldProduct.status
    };
    
    const newValues = {
      name: updatedProduct.name,
      description: updatedProduct.description,
      price: updatedProduct.price,
      category: updatedProduct.category.name,
      stock: updatedProduct.stock,
      sku: updatedProduct.sku,
      status: updatedProduct.status
    };
    
    await logActivity(
      'update',
      'product',
      updatedProduct._id,
      updatedProduct.name,
      req.user.id,
      req.user.username,
      oldValues,
      newValues,
      `อัพเดทสินค้า: ${updatedProduct.name} (SKU: ${updatedProduct.sku})`
    );
    
    res.json({
      message: 'อัปเดตสินค้าเรียบร้อยแล้ว',
      product: updatedProduct
    });
  } catch (error) {
    console.error('Error updating product:', error);
    if (error.code === 11000) {
      return res.status(400).json({ message: 'SKU นี้มีอยู่แล้ว' });
    }
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการอัปเดตสินค้า', error: error.message });
  }
});

// DELETE - ลบสินค้า
app.delete('/api/products/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const productId = req.params.id;
    
    const productToDelete = await Product.findOne({ _id: productId });
    
    if (!productToDelete) {
      return res.status(404).json({ 
        message: 'ไม่พบสินค้าที่ต้องการลบ',
        success: false,
        id: productId
      });
    }

    const deleteResult = await Product.deleteOne({ _id: productId });
    
    if (deleteResult.deletedCount === 1) {
      // บันทึก activity log
      await logActivity(
        'delete',
        'product',
        productToDelete._id,
        productToDelete.name,
        req.user.id,
        req.user.username,
        {
          name: productToDelete.name,
          sku: productToDelete.sku,
          price: productToDelete.price,
          stock: productToDelete.stock
        },
        null,
        `ลบสินค้า: ${productToDelete.name} (SKU: ${productToDelete.sku})`
      );
      
      res.json({ 
        message: 'ลบสินค้าเรียบร้อยแล้ว', 
        success: true,
        deletedProduct: {
          id: productToDelete._id,
          name: productToDelete.name,
          sku: productToDelete.sku
        }
      });
    } else {
      res.status(500).json({ 
        message: 'เกิดข้อผิดพลาดในการลบสินค้า',
        success: false,
        deleteResult: deleteResult
      });
    }
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ 
      message: 'เกิดข้อผิดพลาดในการลบสินค้า', 
      error: error.message 
    });
  }
});

// GET - สถิติสินค้าสำหรับ Dashboard
app.get('/api/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    // นับจำนวนสินค้าทั้งหมด
    const totalProducts = await Product.countDocuments();
    
    // นับจำนวนสินค้าตาม status
    const statusStats = await Product.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // นับจำนวนสินค้าต่อหมวดหมู่
    const categoryStats = await Product.aggregate([
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      { $unwind: '$categoryInfo' },
      {
        $group: {
          _id: '$category',
          categoryName: { $first: '$categoryInfo.name' },
          count: { $sum: 1 },
          totalValue: { $sum: { $multiply: ['$price', '$stock'] } },
          avgPrice: { $avg: '$price' }
        }
      },
      { $sort: { count: -1 } }
    ]);
    
    // คำนวณมูลค่ารวม
    const totalValue = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalValue: { $sum: { $multiply: ['$price', '$stock'] } },
          totalStock: { $sum: '$stock' }
        }
      }
    ]);
    
    res.json({
      totalProducts,
      statusStats,
      categoryStats,
      totalValue: totalValue[0] || { totalValue: 0, totalStock: 0 }
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสถิติ', error: error.message });
  }
});

// POST - เพิ่มข้อมูลสินค้าตัวอย่าง
app.post('/api/products/seed', async (req, res) => {
  try {
    // ดึงหมวดหมู่ที่มีอยู่
    const categories = await Category.find();
    if (categories.length === 0) {
      return res.status(400).json({ message: 'ไม่พบหมวดหมู่ กรุณาเพิ่มหมวดหมู่ก่อน' });
    }
    
    const sampleProducts = [
      {
        name: 'iPhone 15 Pro',
        description: 'สมาร์ทโฟนล่าสุดจาก Apple พร้อมชิป A17 Pro',
        price: 39900,
        category: categories[0]._id,
        stock: 50,
        sku: 'IP15PRO001',
        status: 'active'
      },
      {
        name: 'Samsung Galaxy S24',
        description: 'สมาร์ทโฟน Android ชั้นนำ พร้อม AI',
        price: 29900,
        category: categories[0]._id,
        stock: 30,
        sku: 'SGS24001',
        status: 'active'
      },
      {
        name: 'MacBook Air M3',
        description: 'แล็ปท็อปบางเบา พร้อมชิป Apple M3',
        price: 42900,
        category: categories[0]._id,
        stock: 20,
        sku: 'MBA2024001',
        status: 'active'
      }
    ];
    
    // ลบข้อมูลเก่าออกก่อน
    await Product.deleteMany({});
    
    const createdProducts = await Product.insertMany(sampleProducts);
    const populatedProducts = await Product.find().populate('category');
    
    res.status(201).json({
      message: 'เพิ่มข้อมูลสินค้าตัวอย่างเรียบร้อยแล้ว',
      products: populatedProducts
    });
  } catch (error) {
    console.error('Error seeding products:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเพิ่มข้อมูลตัวอย่าง', error: error.message });
  }
});

// Helper function สำหรับบันทึก Activity Log
const logActivity = async (action, entityType, entityId, entityName, userId, userName, oldValues = null, newValues = null, details = '') => {
  try {
    const activityLog = new ActivityLog({
      action,
      entityType,
      entityId,
      entityName,
      user: userId,
      userName,
      oldValues,
      newValues,
      details
    });
    await activityLog.save();
  } catch (error) {
    console.error('Error logging activity:', error);
  }
};

// ===== REPORTS API ENDPOINTS =====

// GET - ดึงสถิติโดยรวม
app.get('/api/reports/statistics', authenticateToken, async (req, res) => {
  try {
    // นับจำนวนสินค้าทั้งหมด
    const totalProducts = await Product.countDocuments();
    
    // นับจำนวนหมวดหมู่ทั้งหมด
    const totalCategories = await Category.countDocuments();
    
    // นับจำนวนสินค้าใกล้หมด (< 10 ชิ้น)
    const lowStockProducts = await Product.countDocuments({ stock: { $lt: 10 } });
    
    // คำนวณมูลค่าสินค้าคงคลังรวม
    const inventoryValue = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalValue: { $sum: { $multiply: ['$price', '$stock'] } },
          totalStock: { $sum: '$stock' }
        }
      }
    ]);
    
    // สถิติตาม status
    const statusStats = await Product.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // สถิติตามหมวดหมู่
    const categoryStats = await Product.aggregate([
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      { $unwind: '$categoryInfo' },
      {
        $group: {
          _id: '$category',
          categoryName: { $first: '$categoryInfo.name' },
          count: { $sum: 1 },
          totalValue: { $sum: { $multiply: ['$price', '$stock'] } },
          avgPrice: { $avg: '$price' }
        }
      },
      { $sort: { count: -1 } }
    ]);
    
    res.json({
      success: true,
      data: {
        totalProducts,
        totalCategories,
        lowStockProducts,
        totalValue: inventoryValue[0]?.totalValue || 0,
        totalStock: inventoryValue[0]?.totalStock || 0,
        statusStats,
        categoryStats
      }
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ 
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสถิติ', 
      error: error.message 
    });
  }
});

// GET - ดึงประวัติการอัพเดท/Activity Logs
app.get('/api/reports/history', authenticateToken, async (req, res) => {
  try {
    const { 
      timeRange = '30', // จำนวนวันย้อนหลัง
      action, // create, update, delete
      entityType, // product, category, user
      userId,
      page = 1,
      limit = 50
    } = req.query;
    
    // สร้าง filter
    let filter = {};
    
    // กรองตามช่วงเวลา
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(timeRange));
    filter.timestamp = { $gte: daysAgo };
    
    // กรองตามประเภทการกระทำ
    if (action && action !== 'all') {
      filter.action = action;
    }
    
    // กรองตามประเภทของ entity
    if (entityType && entityType !== 'all') {
      filter.entityType = entityType;
    }
    
    // กรองตามผู้ใช้
    if (userId) {
      filter.user = userId;
    }
    
    // คำนวณ pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // ดึงข้อมูล Activity Logs พร้อม populate user info
    const activityLogs = await ActivityLog.find(filter)
      .populate('user', 'username role')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    // นับจำนวนทั้งหมด
    const total = await ActivityLog.countDocuments(filter);
    
    res.json({
      success: true,
      data: activityLogs,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / parseInt(limit)),
        count: activityLogs.length,
        totalRecords: total
      }
    });
  } catch (error) {
    console.error('Error fetching activity history:', error);
    res.status(500).json({ 
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลประวัติ', 
      error: error.message 
    });
  }
});

// GET - ดึงรายงานสินค้าใกล้หมด
app.get('/api/reports/low-stock', authenticateToken, async (req, res) => {
  try {
    const { threshold = 10 } = req.query;
    
    const lowStockProducts = await Product.find({ 
      stock: { $lt: parseInt(threshold) } 
    })
      .populate('category', 'name')
      .sort({ stock: 1 });
    
    res.json({
      success: true,
      data: lowStockProducts,
      count: lowStockProducts.length
    });
  } catch (error) {
    console.error('Error fetching low stock report:', error);
    res.status(500).json({ 
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงรายงานสินค้าใกล้หมด', 
      error: error.message 
    });
  }
});

// GET - ดึงรายงานการเปลี่ยนแปลงของสินค้าเฉพาะ
app.get('/api/reports/product-changes/:productId', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { days = 30 } = req.query;
    
    // คำนวณวันที่ย้อนหลัง
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days));
    
    const changes = await ActivityLog.find({
      entityType: 'product',
      entityId: productId,
      timestamp: { $gte: daysAgo }
    })
      .populate('user', 'username role')
      .sort({ timestamp: -1 });
    
    // ดึงข้อมูลสินค้าปัจจุบัน
    const product = await Product.findById(productId).populate('category');
    
    res.json({
      success: true,
      data: {
        product,
        changes
      }
    });
  } catch (error) {
    console.error('Error fetching product changes:', error);
    res.status(500).json({ 
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลการเปลี่ยนแปลงสินค้า', 
      error: error.message 
    });
  }
});

// Default route
app.get('/', (req, res) => {
  res.json({ 
    message: 'Stock Store API Server กำลังทำงาน',
    endpoints: {
      // Authentication endpoints
      'POST /api/auth/register': 'ลงทะเบียนผู้ใช้ใหม่',
      'POST /api/auth/login': 'เข้าสู่ระบบ',
      'POST /api/auth/logout': 'ออกจากระบบ',
      'GET /api/auth/profile': 'ดึงข้อมูลโปรไฟล์ผู้ใช้',
      'POST /api/auth/seed': 'เพิ่มข้อมูลผู้ใช้ตัวอย่าง',
      
      // Category endpoints
      'GET /api/categories': 'ดึงข้อมูลหมวดหมู่ทั้งหมด',
      'GET /api/categories/:id': 'ดึงข้อมูลหมวดหมู่ตาม ID',
      'POST /api/categories': 'เพิ่มหมวดหมู่ใหม่',
      'PUT /api/categories/:id': 'อัปเดตหมวดหมู่',
      'DELETE /api/categories/:id': 'ลบหมวดหมู่',
      'POST /api/categories/seed': 'เพิ่มข้อมูลหมวดหมู่ตัวอย่าง',
      
      // Product endpoints
      'GET /api/products': 'ดึงข้อมูลสินค้าทั้งหมด (รองรับ filter)',
      'GET /api/products/:id': 'ดึงข้อมูลสินค้าตาม ID',
      'POST /api/products': 'เพิ่มสินค้าใหม่',
      'PUT /api/products/:id': 'อัปเดตสินค้า',
      'DELETE /api/products/:id': 'ลบสินค้า',
      'POST /api/products/seed': 'เพิ่มข้อมูลสินค้าตัวอย่าง',
      
      // Dashboard endpoints
      'GET /api/dashboard/stats': 'ดึงสถิติสำหรับ Dashboard',
      
      // Reports endpoints
      'GET /api/reports/statistics': 'ดึงสถิติโดยรวมสำหรับรายงาน',
      'GET /api/reports/history': 'ดึงประวัติการอัพเดท/Activity Logs',
      'GET /api/reports/low-stock': 'ดึงรายงานสินค้าใกล้หมด',
      'GET /api/reports/product-changes/:productId': 'ดึงประวัติการเปลี่ยนแปลงของสินค้า'
    }
  });
});

// Start server
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server กำลังทำงานที่ port ${PORT}`);
  console.log(`Server URL: http://localhost:${PORT}`);
});

server.on('error', (error) => {
  console.error('Server error:', error);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

module.exports = app;
