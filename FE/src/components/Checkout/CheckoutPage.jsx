import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import styles from "./styles.module.scss";
import { useAppContext } from "../../context/AppContext";
import Footer from "../Footer/Footer";
import VoucherForm from "../Voucher/VoucherForm";

function CheckoutPage() {
  const { cart, fetchCart, setCart } = useAppContext();
  const navigate = useNavigate();
  const [shippingAddress, setShippingAddress] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [step, setStep] = useState(1);
  const [pendingItems, setPendingItems] = useState([]);
  const [discountPercentage, setDiscountPercentage] = useState(0);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const shippingFee = 0;

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Vui lòng đăng nhập để tiếp tục thanh toán");
      navigate("/auth");
      return;
    }
    fetchCart();
    fetchPendingItems();
  }, [navigate, fetchCart]);

  const fetchPendingItems = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:8080/tirashop/orders/pending", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();
      if (data.status === "success") {
        setPendingItems(data.data || []);
      } else {
        toast.error(data.message || "Không thể tải danh sách đơn hàng đang chờ");
      }
    } catch (err) {
      toast.error("Lỗi khi tải danh sách đơn hàng đang chờ: " + err.message);
    }
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.productPrice || 0) * (item.quantity || 0),
    0
  );
  const total = subtotal + shippingFee - voucherDiscount;

  const handleNextStep = () => {
    if (!phone) {
      toast.error("Vui lòng nhập số điện thoại");
      return;
    }
    if (!phone.startsWith("0")) {
      toast.error("Số điện thoại phải bắt đầu bằng số 0");
      return;
    }
    if (!email) {
      toast.error("Vui lòng nhập email");
      return;
    }
    if (!email.endsWith("@gmail.com")) {
      toast.error("Email phải có đuôi @gmail.com");
      return;
    }
    if (!shippingAddress.trim()) {
      toast.error("Vui lòng nhập địa chỉ giao hàng");
      return;
    }
    setStep(2);
  };

  const handlePreviousStep = () => {
    setStep(1);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error("Giỏ hàng của bạn đang trống");
      return;
    }
    if (!shippingAddress.trim()) {
      toast.error("Vui lòng nhập địa chỉ giao hàng");
      return;
    }
    if (!phone) {
      toast.error("Vui lòng nhập số điện thoại");
      return;
    }
    if (!phone.startsWith("0")) {
      toast.error("Số điện thoại phải bắt đầu bằng số 0");
      return;
    }
    if (!email) {
      toast.error("Vui lòng nhập email");
      return;
    }
    if (!email.endsWith("@gmail.com")) {
      toast.error("Email phải có đuôi @gmail.com");
      return;
    }
    if (!paymentMethod) {
      toast.error("Vui lòng chọn phương thức thanh toán");
      return;
    }
    if (paymentMethod !== "cod") {
      toast.error("Chỉ hỗ trợ thanh toán khi nhận hàng (COD) trong quy trình này");
      return;
    }

    const confirmCheckout = window.confirm(
      "Bạn có chắc chắn muốn đặt đơn hàng này chứ?"
    );
    if (!confirmCheckout) return;

    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:8080/tirashop/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shippingAddress,
          phone,
          email,
          voucherCode: voucherCode || null,
          paymentMethod,
        }),
      });

      if (!response.ok) {
        throw new Error("Yêu cầu thanh toán thất bại");
      }

      const data = await response.json();
      if (data.status === "success") {
        toast.success("Đặt hàng thành công!");
        setCart([]);
        setVoucherCode("");
        setVoucherDiscount(0);
        setDiscountPercentage(0);
        setPhone("");
        setEmail("");
        setTimeout(() => navigate("/order-success"), 1500);
      } else {
        setError(data.message || "Thanh toán thất bại");
        toast.error(data.message || "Thanh toán thất bại");
      }
    } catch (err) {
      setError(err.message);
      toast.error("Thanh toán thất bại: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const paymentMethods = [{ id: "cod", name: "Thanh Toán Khi Nhận Hàng (COD)" }];

  return (
    <div className={styles.checkoutPageWrapper}>
      <div className={styles.checkoutPage}>
        <div className={styles.checkoutHeader}>
          <h1>Thanh Toán</h1>
          <div className={styles.checkoutSteps}>
            <div className={`${styles.step} ${step >= 1 ? styles.active : ""}`}>
              <div className={styles.stepNumber}>1</div>
              <span>Thông tin vận chuyển</span>
            </div>
            <div className={styles.stepDivider}></div>
            <div className={`${styles.step} ${step >= 2 ? styles.active : ""}`}>
              <div className={styles.stepNumber}>2</div>
              <span>Phương thức thanh toán</span>
            </div>
          </div>
        </div>

        {cart.length === 0 ? (
          <div className={styles.emptyCartContainer}>
            <div className={styles.emptyCartIcon}>🛒</div>
            <p className={styles.emptyCart}>
              Giỏ hàng của bạn đang trống. Vui lòng thêm sản phẩm để tiếp tục.
            </p>
            <button
              className={styles.continueShoppingBtn}
              onClick={() => navigate("/products")}
            >
              Tiếp Tục Mua Sắm
            </button>
          </div>
        ) : (
          <div className={styles.checkoutContainer}>
            <div className={styles.checkoutContent}>
              {step === 1 && (
                <div className={styles.shippingStep}>
                  <div className={styles.formSection}>
                    <h2>Địa Chỉ Vận Chuyển</h2>
                    <div className={styles.formGroup}>
                      <label htmlFor="fullname">Họ Tên</label>
                      <input
                        type="text"
                        id="fullname"
                        placeholder="Họ và tên"
                        className={styles.formInput}
                      />
                    </div>
                    <div className={styles.formRow}>
                      <div className={styles.formGroup}>
                        <label htmlFor="phone">Số Điện Thoại</label>
                        <input
                          type="tel"
                          id="phone"
                          placeholder="0xxxxxxxxx"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className={styles.formInput}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="email">Email</label>
                        <input
                          type="email"
                          id="email"
                          placeholder="example@gmail.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={styles.formInput}
                          required
                        />
                      </div>
                    </div>
                    <div className={styles.formGroup}>
                      <label htmlFor="address">Địa Chỉ Chi Tiết</label>
                      <textarea
                        id="address"
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="Số nhà, số ngách, số ngõ, tên đường,..."
                        required
                        rows="3"
                        className={styles.addressInput}
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label htmlFor="note">Ghi Chú Đơn Hàng (không bắt buộc)</label>
                      <textarea
                        id="note"
                        placeholder="Ghi chú về đơn hàng của bạn, ví dụ: hướng dẫn giao hàng đặc biệt."
                        rows="2"
                        className={styles.noteInput}
                      />
                    </div>
                  </div>
                  <div className={styles.formActions}>
                    <button
                      type="button"
                      className={styles.backBtn}
                      onClick={() => navigate("/cart")}
                    >
                      Giỏ Hàng
                    </button>
                    <button
                      type="button"
                      className={styles.continueBtn}
                      onClick={handleNextStep}
                    >
                      Tiếp Tục
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className={styles.paymentStep}>
                  <h2>Phương Thức Thanh Toán</h2>
                  <div className={styles.paymentMethods}>
                    {paymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className={`${styles.paymentMethod} ${
                          paymentMethod === method.id ? styles.selected : ""
                        }`}
                        onClick={() => setPaymentMethod(method.id)}
                      >
                        <div className={styles.paymentMethodRadio}>
                          <input
                            type="radio"
                            id={method.id}
                            name="paymentMethod"
                            value={method.id}
                            checked={paymentMethod === method.id}
                            onChange={() => setPaymentMethod(method.id)}
                          />
                          <span className={styles.radioCheckmark}></span>
                        </div>
                        <label htmlFor={method.id}>{method.name}</label>
                      </div>
                    ))}
                  </div>

                  <div className={styles.voucherSection}>
                    <h3>Mã Giảm Giá</h3>
                    <VoucherForm
                      subtotal={subtotal}
                      setVoucherDiscount={setVoucherDiscount}
                      voucherCode={voucherCode}
                      setVoucherCode={setVoucherCode}
                      setDiscountPercentage={setDiscountPercentage}
                    />
                  </div>

                  {error && <p className={styles.errorMessage}>{error}</p>}

                  <div className={styles.formActions}>
                    <button
                      type="button"
                      className={styles.backBtn}
                      onClick={handlePreviousStep}
                    >
                      Quay Lại
                    </button>
                    <button
                      type="button"
                      disabled={loading || !paymentMethod}
                      className={styles.placeOrderBtn}
                      onClick={handleCheckout}
                    >
                      {loading ? "Đang Xử Lý..." : "Đặt Hàng"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className={styles.orderSummary}>
              <h2>Tóm Tắt Đơn Hàng</h2>
              <div className={styles.cartItems}>
                {cart.map((item) => (
                  <div key={item.cartId} className={styles.cartItem}>
                    <div className={styles.itemImageContainer}>
                      <img
                        src={
                          item.productImage || "https://via.placeholder.com/60"
                        }
                        alt={item.productName || "Sản phẩm"}
                        className={styles.itemImage}
                      />
                      <span className={styles.itemQuantity}>
                        {item.quantity}
                      </span>
                    </div>
                    <div className={styles.itemDetails}>
                      <h3>{item.productName || "Sản phẩm không xác định"}</h3>
                      <p className={styles.itemSize}>
                        Kích thước: {item.size || "N/A"}
                      </p>
                    </div>
                    <p className={styles.itemPrice}>
                      {(item.productPrice * item.quantity).toLocaleString("en-US")} VND
                    </p>
                  </div>
                ))}
              </div>

              <div className={styles.divider}></div>

              <div className={styles.summaryDetails}>
                <div className={styles.summaryRow}>
                  <span>Tổng phụ:</span>
                  <span>{subtotal.toLocaleString("en-US")} VND</span>
                </div>
                <div className={styles.summaryRow}>
                  <span>Phí Ship:</span>
                  <span>{shippingFee === 0 ? "Miễn phí" : `${shippingFee.toLocaleString("en-US")} VND`}</span>
                </div>
                {voucherDiscount > 0 && (
                  <div className={styles.summaryRow}>
                    <span>
                      Mã Giảm Giá ({voucherCode || "Voucher"}
                      {discountPercentage > 0 ? ` - ${discountPercentage}%` : ""}):
                    </span>
                    <span className={styles.discountValue}>
                      -{voucherDiscount.toLocaleString("en-US")} VND
                    </span>
                  </div>
                )}
                <div className={styles.divider}></div>
                <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                  <span>Tổng:</span>
                  <span className={styles.totalAmount}>
                    {total.toLocaleString("en-US")} VND
                  </span>
                </div>
                <div className={styles.taxNote}>
                  <p>Đã bao gồm VAT (nếu có)</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}

export default CheckoutPage;