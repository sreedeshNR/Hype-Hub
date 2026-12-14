
const dotenv = require("dotenv");
dotenv.config();
const express = require("express");
const path = require("path");
const connectDB = require("./config/db");
const setupMiddleware = require("./middlewares/setupMiddleware");

connectDB();

const app = express();

// View Engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// All middleware in one place
setupMiddleware(app);

const homeController = require("./controllers/user/homeController");

// Root Route
app.get("/", homeController.getLandingPage);

// Routes
const authRoutes = require("./routes/user/authRoutes");
const homeRoutes = require("./routes/user/homeRoutes");
const profileRoutes = require("./routes/user/profileRoutes");
const addressRoutes = require("./routes/user/addressRoutes");
const adminAuthRoutes = require("./routes/admin/adminAuthRoutes");
const adminRoutes = require("./routes/admin/adminRoutes");
const categoryRoutes = require("./routes/admin/categoryRoutes")
const brandRoutes = require("./routes/admin/brandRoutes")
const productRoutes = require("./routes/admin/productRoutes")
const adminOrderRoutes = require("./routes/admin/orderRoutes")
const inventoryRoutes = require("./routes/admin/inventoryRoutes")
const adminCouponRoutes = require("./routes/admin/couponRoutes")
const adminOfferRoutes = require("./routes/admin/offerRoutes")
const adminReportRoutes = require("./routes/admin/reportRoutes")
const userProductRoutes = require("./routes/user/productRoutes")
const cartRoutes = require("./routes/user/cartRoutes")
const wishlistRoutes = require("./routes/user/wishlistRoutes")
const checkoutRoutes = require("./routes/user/checkoutRoutes")
const orderRoutes = require("./routes/user/orderRoutes")
const userCouponRoutes = require("./routes/user/couponRoutes")
const walletRoutes = require("./routes/user/walletRoutes")

const errorHandler = require("./middlewares/errorMiddleware");

app.use("/", homeRoutes);

app.use("/", authRoutes);
app.use("/", profileRoutes);
app.use("/", addressRoutes);

app.use("/", adminAuthRoutes);
app.use("/", adminRoutes);

app.use("/", categoryRoutes);
app.use("/", brandRoutes);
app.use("/", productRoutes);
app.use("/", adminOrderRoutes);
app.use("/", inventoryRoutes);
app.use("/", adminCouponRoutes);
app.use("/", adminOfferRoutes);
app.use("/", adminReportRoutes);

app.use("/", userProductRoutes)
app.use("/", cartRoutes);
app.use("/", wishlistRoutes);
app.use("/", checkoutRoutes);
app.use("/", orderRoutes);
app.use("/", userCouponRoutes);
app.use("/", walletRoutes);

app.use(errorHandler)


// 404
app.use((req, res) => {
  res.status(404).render("user/404", { layout: false });
});


app.listen(process.env.PORT || 3000, () => {
  console.log("Server running on http://localhost:3000");
});