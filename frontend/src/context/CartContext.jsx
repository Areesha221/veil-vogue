import { createContext, useContext, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';
import axios from 'axios';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { user, loading } = useAuth();
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('vv-cart');
    return saved ? JSON.parse(saved) : [];
  });

  const GUEST_WISHLIST_KEY = 'vv-wishlist-guest';
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const normalizeWishlistItem = (item) => {
    const product = item?.product || item;
    if (!product?._id) return null;
    return { product };
  };

  const saveGuestWishlist = (items) => {
    try { localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(items)); } catch {}
  };

  // Sync wishlist with auth state. Keep guest cart intact for guest checkout.
  useEffect(() => {
    if (loading) return;

    if (user) {
      (async () => {
        await fetchWishlist();
      })();
    } else {
      try {
        const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
        setWishlist(saved ? JSON.parse(saved) : []);
      } catch {
        setWishlist([]);
      }
    }
  }, [user, loading]);

  useEffect(() => {
    localStorage.setItem('vv-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!user) saveGuestWishlist(wishlist);
  }, [wishlist, user]);

  const fetchWishlist = async () => {
    if (!user) return;
    setWishlistLoading(true);
    try {
      const token = (localStorage.getItem('veil-vogue-token') || sessionStorage.getItem('veil-vogue-token')) || localStorage.getItem('token');
      const { data } = await axios.get('/api/wishlist', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const serverItems = Array.isArray(data) ? data : [];

      // Merge guest wishlist into server wishlist once after login
      let guestItems = [];
      try { guestItems = JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY) || '[]'); } catch {}
      const serverIds = new Set(serverItems.map((i) => String(i?.product?._id || i?._id || i?.product || '')));
      const toMerge = (Array.isArray(guestItems) ? guestItems : [])
        .map(normalizeWishlistItem)
        .filter((i) => i && !serverIds.has(String(i.product._id)));

      let merged = serverItems;
      for (const item of toMerge) {
        try {
          const res = await axios.post('/api/wishlist/add', { productId: item.product._id }, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
          if (Array.isArray(res.data)) merged = res.data;
        } catch (e) {
          // ignore individual merge failures
        }
      }

      setWishlist(Array.isArray(merged) ? merged : []);
      if (toMerge.length) localStorage.removeItem(GUEST_WISHLIST_KEY);
    } catch (error) {
      if (error?.response?.status === 401) setWishlist([]);
      else console.error('Error fetching wishlist:', error);
    } finally {
      setWishlistLoading(false);
    }
  };

  const addToCart = (product, variant = null, qty = 1) => {
    if (!product.price || isNaN(product.price)) {
      toast.error('Product price is invalid');
      return;
    }

    setCart(prev => {
      const key = `${product._id}-${variant || 'default'}`;
      const existing = prev.find(i => i.key === key);
      if (existing) {
        toast.success('Quantity updated');
        return prev.map(i => i.key === key ? { ...i, quantity: i.quantity + qty } : i);
      }
      toast.success('Added to cart');
      return [...prev, { key, product, variant, quantity: qty }];
    });
  };

  const removeFromCart = (key) => {
    setCart(prev => prev.filter(i => i.key !== key));
    toast.success('Removed from cart');
  };

  const updateQty = (key, qty) => {
    if (qty < 1) return removeFromCart(key);
    setCart(prev => prev.map(i => i.key === key ? { ...i, quantity: qty } : i));
  };

  const clearCart = () => {
    setCart([]);
    toast.success('Cart cleared');
  };

  const addToWishlist = async (product) => {
    const productId = product?._id || product;
    if (!productId) return false;

    if (!user) {
      setWishlist((prev) => {
        if (prev.some((i) => String(i?.product?._id || i?._id || i?.product) === String(productId))) return prev;
        const next = [...prev, { product: product?._id ? product : { _id: productId } }];
        saveGuestWishlist(next);
        return next;
      });
      toast.success('Added to wishlist');
      return true;
    }

    try {
      const token = (localStorage.getItem('veil-vogue-token') || sessionStorage.getItem('veil-vogue-token')) || localStorage.getItem('token');
      const { data } = await axios.post(
        '/api/wishlist/add',
        { productId },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );

      setWishlist(Array.isArray(data) ? data : []);
      toast.success('Added to wishlist');
      return true;
    } catch (error) {
      if (error.response?.status === 400) {
        await fetchWishlist();
        return true;
      }
      toast.error(error.response?.data?.message || 'Failed to add to wishlist');
      return false;
    }
  };

  const removeFromWishlist = async (productId) => {
    if (!productId) return false;

    if (!user) {
      setWishlist((prev) => {
        const next = prev.filter((i) => String(i?.product?._id || i?._id || i?.product) !== String(productId));
        saveGuestWishlist(next);
        return next;
      });
      toast.success('Removed from wishlist');
      return true;
    }

    try {
      const token = (localStorage.getItem('veil-vogue-token') || sessionStorage.getItem('veil-vogue-token')) || localStorage.getItem('token');
      const { data } = await axios.post(
        '/api/wishlist/remove',
        { productId },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );

      setWishlist(Array.isArray(data) ? data : []);
      toast.success('Removed from wishlist');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove from wishlist');
      return false;
    }
  };

  const isInWishlist = (productId) => {
    return wishlist.some((item) =>
      String(item?.product?._id || item?._id || item?.product || '') === String(productId || '')
    );
  };

  const toggleWishlist = async (product) => {
    const productId = product?._id || product;
    if (!productId) return false;
    if (isInWishlist(productId)) return removeFromWishlist(productId);
    return addToWishlist(product);
  };

  // ✅ Safe subtotal/pricing calculation (kept consistent with backend offers)
  const subtotal = cart.reduce((sum, item) => {
    const price = item.product?.price || 0;
    const quantity = item.quantity || 1;
    return sum + (price * quantity);
  }, 0);

  const discount = subtotal > 10000 ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal > 3000 ? 0 : 200;
  const total = Math.max(0, subtotal - discount + shipping);

  const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <CartContext.Provider value={{
      cart, addToCart, removeFromCart, updateQty, clearCart,
      wishlist, addToWishlist, removeFromWishlist, toggleWishlist, isInWishlist,
      wishlistLoading,
      subtotal,
      discount,
      shipping,
      total,
      cartCount
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);