const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000; // متوافق مع Render

app.use(express.json());
app.use(express.static('public')); 
// السطر التالي هو الأهم لعمل الـ PDF والفيديوهات:
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 1. إعداد التخزين (ضبط المسارات باستخدام path)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = 'uploads/';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        // إنشاء اسم فريد للملف مع الحفاظ على الامتداد الأصلي
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 1024 * 1024 * 1000 } // 1 جيجا
});

// 2. التأكد من ملف قاعدة البيانات
const DB_FILE = 'database.json';
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ posts: [] }));
}

// 3. جلب المنشورات
app.get('/api/posts', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DB_FILE));
    res.json(data.posts || []);
});

// 4. رفع الملفات (يدعم فيديو، صور، PDF)
app.post('/api/upload', upload.single('video'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "لم يتم اختيار ملف" });

    const data = JSON.parse(fs.readFileSync(DB_FILE));
    const newPost = {
        id: Date.now().toString(),
        name: req.body.title || "بدون عنوان",
        url: `/uploads/${req.file.filename}`, // الرابط الذي سيستخدمه المتصفح
        type: req.file.mimetype, // يحفظ النوع (application/pdf أو video/mp4)
        hearts: 0,
        author: req.body.author || "مجهول"
    };

    data.posts.unshift(newPost);
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    res.json({ success: true });
});

// 5. نظام الإعجابات
app.post('/api/like', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DB_FILE));
    const { postId } = req.body;
    const post = data.posts.find(p => p.id === postId);
    if (post) {
        post.hearts++;
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        res.json({ success: true, hearts: post.hearts });
    }
});

// 6. حذف منشور
app.post('/api/delete', (req, res) => {
    let data = JSON.parse(fs.readFileSync(DB_FILE));
    const initialCount = data.posts.length;
    data.posts = data.posts.filter(p => p.name !== req.body.name);
    
    if (data.posts.length < initialCount) {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        res.json({ success: true });
    } else {
        res.status(404).json({ success: false });
    }
});

app.listen(PORT, () => console.log(`السيرفر يعمل بنجاح على الرابط: http://localhost:${PORT}`));