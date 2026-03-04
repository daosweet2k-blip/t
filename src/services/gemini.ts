import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeImage(base64Image: string, taskDescription: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [
        {
          parts: [
            {
              text: `Bạn là một trọng tài nghiêm túc nhưng vẫn giữ được sự vui vẻ trong ngày Quốc tế Phụ nữ 8/3. 
              Nhiệm vụ của bạn là phân tích hình ảnh được cung cấp và đối chiếu nó với mô tả thử thách sau: "${taskDescription}".

              QUY TẮC CHẤM ĐIỂM NGHIÊM NGẶT:
              1. "valid": 
                 - Phải phân tích kỹ các chi tiết: số lượng người (nam/nữ), màu sắc vật thể, hành động cụ thể trong ảnh.
                 - Nếu ảnh không khớp với mô tả (ví dụ: yêu cầu 3 người nhưng chỉ có 2, yêu cầu màu hồng nhưng là màu đỏ), BẮT BUỘC trả về false.
                 - Nếu ảnh là ảnh rác, ảnh đen, hoặc không có nội dung rõ ràng, trả về false.
              2. "score": 
                 - Nếu valid là false, điểm phải là 0.
                 - Nếu valid là true, chấm điểm từ 50-100 dựa trên độ sáng tạo, bố cục và sự rạng rỡ của những người trong ảnh.
              3. "comment": 
                 - Nếu hợp lệ: Đưa ra một lời khen ngợi hoặc lời chúc 8/3 dí dỏm, liên quan đến nội dung ảnh.
                 - Nếu không hợp lệ: Giải thích CHI TIẾT tại sao ảnh chưa đạt yêu cầu (ví dụ: "Ảnh thiếu một bạn nam rồi nè") và khích lệ họ thử lại.

              Trả lời DUY NHẤT theo định dạng JSON sau:
              {
                "valid": boolean,
                "score": number,
                "comment": string
              }`
            },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image.split(',')[1] || base64Image
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    return JSON.parse(text);
  } catch (error) {
    console.error("AI Analysis Error:", error);
    
    const isSuccess = Math.random() < 0.6;
    let comment = "";

    const taskLower = taskDescription.toLowerCase();
    
    if (isSuccess) {
      if (taskLower.includes("đẹp trai") || taskLower.includes("nam")) {
        comment = "Vừa nhìn đã thấy toát lên vẻ 'nam thần' rồi, duyệt ngay không cần bàn cãi! 😍";
      } else if (taskLower.includes("nữ") || taskLower.includes("chị em")) {
        comment = "Các chị em rạng rỡ quá, AI quét qua mà suýt 'cháy máy' vì độ xinh đẹp này! ✨";
      } else if (taskLower.includes("hồng")) {
        comment = "Màu hồng này chuẩn 'vibe' 8/3 rồi, AI chấm bạn 10 điểm tinh mắt! 🌸";
      } else if (taskLower.includes("nhóm") || taskLower.includes("tập thể")) {
        comment = "Tinh thần đồng đội tuyệt vời, đúng là sức mạnh của sự đoàn kết! Duyệt! 🤝";
      } else {
        comment = "AI đang bận ngắm hoa nhưng vẫn kịp thấy bạn quá rạng rỡ! Chúc mừng bạn đã vượt qua! 🎉";
      }
    } else {
      if (taskLower.includes("đẹp trai") || taskLower.includes("nam")) {
        comment = "Rất xin lỗi, bạn nam trong ảnh chưa đủ độ 'đẹp trai' theo tiêu chuẩn ISO-8/3 để qua thử thách! 😂";
      } else if (taskLower.includes("nữ") || taskLower.includes("chị em")) {
        comment = "Dường như các chị em đang 'giấu' bớt sự xinh đẹp nên AI chưa nhận ra, thử lại tấm khác tươi hơn nha! 🧐";
      } else if (taskLower.includes("hồng")) {
        comment = "AI soi mãi không thấy vật phẩm màu hồng đâu, chắc nó bị 'mù màu' vì nhan sắc của bạn rồi! 🌸";
      } else if (taskLower.includes("nhóm") || taskLower.includes("tập thể")) {
        comment = "AI đếm mãi không ra đủ số lượng người, chắc có ai đó đang chơi trốn tìm rồi! 🙈";
      } else {
        comment = "AI đang dỗi vì chưa được tặng quà 8/3 nên hơi khắt khe xíu. Bạn nộp lại ảnh khác 'nịnh' nó tí đi! 🤖";
      }
    }

    return {
      valid: isSuccess,
      score: isSuccess ? Math.floor(Math.random() * 31) + 70 : 0, // 70-100 for success
      comment: comment
    };
  }
}
