import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import styles from "./styles.module.scss";
import micIcon from "../../assets/images/mic.png";

const Search = ({ isSearchOpen, setIsSearchOpen }) => {
  const navigate = useNavigate();
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timeoutRef = useRef(null);
  const searchRef = useRef(null); // Thêm ref để theo dõi form tìm kiếm

  const RECORDING_DURATION = 2000;
  const MAX_RETRIES = 2;

  // Xử lý khi nhấn ra bên ngoài form tìm kiếm
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };

    if (isSearchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSearchOpen, setIsSearchOpen]);

  const startRecording = () => {
    navigator.mediaDevices
      .getUserMedia({ audio: { sampleRate: 48000, channelCount: 1, noiseSuppression: true, echoCancellation: true } })
      .then((stream) => {
        mediaRecorderRef.current = new MediaRecorder(stream, {
          mimeType: "audio/webm;codecs=opus",
          audioBitsPerSecond: 128000,
        });
        audioChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorderRef.current.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
          if (audioBlob.size < 3000) {
            toast.error("Âm thanh quá ngắn hoặc không rõ. Vui lòng nói lại rõ ràng hơn.");
            stream.getTracks().forEach((track) => track.stop());
            setIsRecording(false);
            return;
          }
          await sendVoiceSearch(audioBlob);
          stream.getTracks().forEach((track) => track.stop());
          setIsRecording(false);
          setIsSearchOpen(false); // Ẩn form sau khi tìm kiếm bằng giọng nói
        };

        mediaRecorderRef.current.start();
        setIsRecording(true);

        timeoutRef.current = setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
            mediaRecorderRef.current.stop();
          }
        }, RECORDING_DURATION);
      })
      .catch((err) => {
        toast.error(`Lỗi truy cập microphone: ${err.message}`);
        setIsRecording(false);
      });
  };

  const handleVoiceSearch = () => {
    if (!isRecording) {
      startRecording();
    }
  };

  const sendVoiceSearch = async (audioBlob, retryCount = 0) => {
    if (audioChunksRef.current.length === 0 || audioBlob.size < 3000) {
      toast.error("Vui lòng nói lại rõ ràng hơn.");
      return;
    }

    const formData = new FormData();
    formData.append("file", audioBlob, "voice-search.webm");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch("http://localhost:8080/tirashop/product/search-vi", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const data = await response.json();
      if (response.ok && data.status === "success") {
        const products = data.data.elementList || [];
        if (products.length === 0) {
          toast.info("Không tìm thấy sản phẩm phù hợp. Vui lòng nói lại rõ ràng hơn.");
          navigate("/category/all", { state: { searchResults: [], query: "Tìm kiếm bằng giọng nói" } });
        } else {
          navigate("/category/all", { state: { searchResults: products, query: "Tìm kiếm bằng giọng nói" } });
        }
      } else {
        if (data.message && data.message.includes("NoHttpResponseException") && retryCount < MAX_RETRIES) {
          toast.warn(`Tìm kiếm bằng giọng nói thất bại do lỗi mạng. Đang thử lại (${retryCount + 1}/${MAX_RETRIES})...`);
          await new Promise((resolve) => setTimeout(resolve, 2000 * (retryCount + 1)));
          return sendVoiceSearch(audioBlob, retryCount + 1);
        }
        toast.error(data.message || "Vui lòng nói lại rõ ràng hơn.");
      }
    } catch (err) {
      if (err.name === "AbortError") {
        toast.error("Tìm kiếm bằng giọng nói hết thời gian. Vui lòng thử lại.");
      } else if (err.message.includes("NoHttpResponseException") && retryCount < MAX_RETRIES) {
        toast.warn(`Tìm kiếm bằng giọng nói thất bại do lỗi mạng. Đang thử lại (${retryCount + 1}/${MAX_RETRIES})...`);
        await new Promise((resolve) => setTimeout(resolve, 2000 * (retryCount + 1)));
        return sendVoiceSearch(audioBlob, retryCount + 1);
      } else {
        toast.error(`Lỗi tìm kiếm bằng giọng nói: ${err.message}. Vui lòng thử lại.`);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleKeyPressSearch = async (event) => {
    if (event.key === "Enter") {
      const query = event.target.value;
      await searchProducts(query);
      setIsSearchOpen(false); // Ẩn form sau khi tìm kiếm bằng Enter
    }
  };

  const searchProducts = async (query) => {
    try {
      if (!query || query.trim() === "") {
        toast.error("Vui lòng nhập từ khóa tìm kiếm.");
        return;
      }

      const response = await fetch(
        `http://localhost:8080/tirashop/product?name=${encodeURIComponent(query)}&language=vi`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        }
      );

      const data = await response.json();
      if (response.ok && data.status === "success") {
        const products = data.data.elementList || [];
        if (products.length === 0) {
          toast.info("Không tìm thấy sản phẩm phù hợp.");
          navigate("/category/all", { state: { searchResults: [], query } });
        } else {
          navigate("/category/all", { state: { searchResults: products, query } });
        }
      } else {
        console.log("Lỗi phản hồi:", data);
        toast.error(data.message || "Không thể tìm kiếm sản phẩm. Vui lòng thử lại.");
      }
    } catch (err) {
      toast.error(`Lỗi tìm kiếm: ${err.message}`);
    }
  };

  if (!isSearchOpen) return null;

  return (
    <div className={styles.searchBar} ref={searchRef}>
      <input
        type="text"
        placeholder="Bạn đang tìm gì?"
        className={styles.searchInput}
        onKeyPress={handleKeyPressSearch}
      />

      <div className={styles.searchIcons}>
        <button
          className={`${styles.iconButton} ${isRecording ? styles.recording : ""}`}
          onClick={handleVoiceSearch}
          disabled={isRecording}
        >
          <img src={micIcon} alt="Tìm kiếm bằng giọng nói" width="24" height="24" />
          <span>Tìm kiếm bằng giọng nói</span>
        </button>

        <button
          className={styles.closeSearch}
          onClick={() => setIsSearchOpen(false)}
        >
          ✖
        </button>
      </div>

      {isRecording && (
        <div className={styles.recordingOverlay}>
          <div className={styles.recordingIndicator}>
            <div className={styles.micContainer}>
              <img src={micIcon} alt="Microphone" className={styles.micIcon} />
              <div className={styles.wave1}></div>
              <div className={styles.wave2}></div>
              <div className={styles.wave3}></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Search;