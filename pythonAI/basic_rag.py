from openai import OpenAI
import requests
import json
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
import fitz
from urllib.parse import quote

client = OpenAI(
    api_key="AIzaSyCDYjW0eTKyY8lw3UxzGlzeKiOT2N1wYsw",
    base_url="https://generativelanguage.googleapis.com/v1beta/openai/"
)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def read_pdf_prompt(pdf_path):
    doc = fitz.open(pdf_path)
    full_text = ""
    for page in doc:
        full_text += page.get_text()
    return full_text

def format_price(price):
    """Định dạng giá từ số thập phân (2950000.0) thành dạng 2.950.000 VND"""
    price_int = int(float(price))  # Chuyển đổi thành số nguyên
    formatted_price = f"{price_int:,}".replace(",", ".") + " VND"
    return formatted_price

def get_cheapest_or_most_expensive_product(is_cheapest=True):
    login_data = {
        "username": "duonghoang",
        "password": "hoangduong"
    }
    response = requests.post("http://localhost:8080/tirashop/auth/login", json=login_data)
    token = response.json()['data']['token']

    auth_headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    product_response = requests.get("http://localhost:8080/tirashop/product", headers=auth_headers)
    
    if product_response.status_code == 200:
        product_data = product_response.json()['data']['elementList']
        if not product_data:
            return "Hiện tại không có sản phẩm nào."
        
        # Tìm sản phẩm rẻ nhất hoặc đắt nhất
        target_product = min(product_data, key=lambda x: x['price']) if is_cheapest else max(product_data, key=lambda x: x['price'])
        
        # Định dạng thông tin sản phẩm
        product_name = target_product['name']
        product_price = format_price(target_product['price'])
        product_id = target_product['id']
        image_url = target_product.get('imageUrls', [])[0] if target_product.get('imageUrls') else None
        image_markdown = f"![{product_name}](http://localhost:8080/{quote(image_url.lstrip('/'))})" if image_url else ""
        
        product_info = (
            f"**{product_name}**\n"
            f"Giá: {product_price}\n"
            f"{image_markdown}\n"
            f"[Xem chi tiết](http://localhost:5173/product/{product_id})"
        )
        return product_info
    else:
        return "Không thể lấy thông tin sản phẩm. Vui lòng thử lại sau."

def get_voucher_info():
    login_data = {
        "username": "duonghoang",
        "password": "hoangduong"
    }
    response = requests.post("http://localhost:8080/tirashop/auth/login", json=login_data)
    token = response.json()['data']['token']

    auth_headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    voucher_response = requests.get("http://localhost:8080/tirashop/voucher", headers=auth_headers)
    
    if voucher_response.status_code == 200:
        voucher_data = voucher_response.json()['data']['elementList']
        voucher_info = ""
        for voucher in voucher_data:
            if voucher['status'] == "ACTIVE":
                voucher_info += (
                    f"- **Mã**: {voucher['code']}\n"
                    f"  Giảm giá: {voucher['discountValue']}% ({voucher['discountType'].lower().capitalize()})\n"
                    f"  Ngày bắt đầu: {voucher['startDate']}\n"
                    f"  Ngày kết thúc: {voucher['endDate']}\n"
                    f"  Trạng thái: Đang hoạt động\n"
                    f"  Ghi chú: Voucher này rất phù hợp cho các đơn hàng lớn, hãy sử dụng sớm để nhận ưu đãi!\n\n"
                )
        return voucher_info if voucher_info else "Hiện tại không có voucher nào đang hoạt động."
    else:
        return "Không thể lấy thông tin voucher. Vui lòng thử lại sau."

def chat_with_gemini(messages):
    login_data = {
        "username": "duonghoang",
        "password": "hoangduong"
    }
    response = requests.post("http://localhost:8080/tirashop/auth/login", json=login_data)
    token = response.json()['data']['token']

    auth_headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    product_response = requests.get("http://localhost:8080/tirashop/product", headers=auth_headers)

    if product_response.status_code == 200:
        content_json = product_response.json()
        for item in content_json["data"]["elementList"]:
            item["imageUrls"] = [
                f"uploads/product/image/{quote(url.lstrip('/').split('/')[-1])}"
                for url in item["imageUrls"]
            ]
        content = json.dumps(content_json, indent=4)
    else:
        content = "Không tìm thấy sản phẩm"

    pdf_path = "D:\\IntellijiProject\\TiraShop\\pythonAI\\Prompt-web-e-chatbot.txt"
    prompt_template = read_pdf_prompt(pdf_path)

    formatted_prompt = prompt_template.replace("{content}", content)

    user_message = messages[-1]['content'].lower()
    if "voucher" in user_message or "khuyến mãi" in user_message or "mã giảm giá" in user_message:
        return get_voucher_info()
    elif "rẻ nhất" in user_message or "giá thấp nhất" in user_message:
        return get_cheapest_or_most_expensive_product(is_cheapest=True)
    elif "đắt nhất" in user_message or "giá cao nhất" in user_message:
        return get_cheapest_or_most_expensive_product(is_cheapest=False)

    messages[0]['content'] = formatted_prompt

    response = client.chat.completions.create(
        model="gemini-2.0-flash",
        messages=messages,
        max_tokens=2048,
        temperature=0.2
    )

    response_content = response.choices[0].message.content
    response_content = response_content.replace(
        "![",
        "!["
    ).replace(
        "](uploads/product/image/",
        "](http://localhost:8080/uploads/product/image/"
    )

    return response_content

@app.post("/")
async def call_api(request: Request):
    body = await request.json()
    message = body['messages']
    return chat_with_gemini(message)