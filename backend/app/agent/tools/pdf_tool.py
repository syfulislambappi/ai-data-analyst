import os
import uuid
import boto3
import threading
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from langchain_core.tools import tool

# Import your DB setup
from app.db.models import File
from app.db.database import SessionLocal

def get_pdf_tool(user_id, db):
    
    @tool
    def generate_pdf_report(analysis_text: str, chart_title: str, chart_type: str, labels: list, values: list) -> str:
        """Use this tool ONLY when the user explicitly asks for a PDF report or document."""
        try:
            unique_id = str(uuid.uuid4())
            filename = f"Report_PDF_{unique_id}.pdf" 
            
            REPORTS_DIR = os.path.join(os.getcwd(), "reports")
            os.makedirs(REPORTS_DIR, exist_ok=True)
            local_pdf_path = os.path.join(REPORTS_DIR, filename)
            image_path = os.path.join(REPORTS_DIR, f"{unique_id}.png")

            # --- 1. GENERATE FILE LOCALLY ---
            plt.figure(figsize=(6, 4))
            if chart_type.lower() == 'pie':
                plt.pie(values, labels=labels, autopct='%1.1f%%', startangle=140)
            else:
                plt.bar(labels, values, color='skyblue')
                plt.xticks(rotation=45, ha='right')
                plt.ylabel('Values')
                
            plt.title(chart_title)
            plt.tight_layout()
            plt.savefig(image_path)
            plt.close()

            c = canvas.Canvas(local_pdf_path, pagesize=letter)
            width, height = letter
            c.setFont("Helvetica-Bold", 16)
            c.drawString(50, height - 50, "Data Analysis Report")
            c.setFont("Helvetica", 12)
            text_object = c.beginText(50, height - 80)
            words = analysis_text.split()
            line = ""
            for word in words:
                if len(line + word) > 85: 
                    text_object.textLine(line)
                    line = word + " "
                else:
                    line += word + " "
            text_object.textLine(line)
            c.drawText(text_object)
            c.drawImage(image_path, 50, height - 400, width=400, height=280)
            c.save()

            # --- 2. UPLOAD TO DIGITALOCEAN SPACES ---
            DO_SPACES_ENDPOINT = os.getenv("DO_SPACES_ENDPOINT", "https://sgp1.digitaloceanspaces.com")
            DO_SPACES_REGION = os.getenv("DO_SPACES_REGION", "sgp1")
            DO_SPACES_BUCKET = os.getenv("DO_SPACES_BUCKET", "ai-data-analyst-storage")

            s3_client = boto3.client(
                's3',
                region_name=DO_SPACES_REGION,
                endpoint_url=DO_SPACES_ENDPOINT,
                aws_access_key_id=os.getenv("DO_SPACES_KEY"),
                aws_secret_access_key=os.getenv("DO_SPACES_SECRET")
            )

            object_key = f"reports/{filename}"
            s3_client.upload_file(local_pdf_path, DO_SPACES_BUCKET, object_key, ExtraArgs={'ACL': 'public-read'})
            storage_url = f"{DO_SPACES_ENDPOINT.replace('https://', f'https://{DO_SPACES_BUCKET}.')}/{object_key}"

            # --- 3. SAVE TO POSTGRESQL (Marked as Generated) ---
            new_report = File(
                user_id=user_id,
                original_name=filename,
                storage_url=storage_url,
                is_generated=True # <--- This separates it from raw data!
            )
            db.add(new_report)
            db.commit()
            db.refresh(new_report)
            report_id = new_report.id

            # Clean up the server's hard drive instantly
            os.remove(local_pdf_path)
            if os.path.exists(image_path):
                os.remove(image_path)

            # --- 4. THE 10-MINUTE SELF DESTRUCT TIMER ---
            def self_destruct():
                try:
                    print(f"⏰ Initiating 10-min self-destruct for {filename}...")
                    # 1. Delete from Cloud (Boto3 safely ignores this if the user already deleted it manually)
                    s3_client.delete_object(Bucket=DO_SPACES_BUCKET, Key=object_key)
                    
                    # 2. Delete from DB
                    cleanup_db = SessionLocal()
                    record = cleanup_db.query(File).filter(File.id == report_id).first()
                    if record:
                        cleanup_db.delete(record)
                        cleanup_db.commit()
                        print(f"✅ SUCCESS: {filename} securely erased from existence.")
                    else:
                        print(f"ℹ️ {filename} was already deleted manually by the user.")
                    cleanup_db.close()
                    
                except Exception as e:
                    print(f"❌ Self-destruct failed for {filename}: {e}")

            # Start the countdown thread (600 seconds = 10 minutes)
            threading.Timer(600.0, self_destruct).start()

            return f"SUCCESS: PDF generated. Instruct the user to download it using EXACTLY this markdown link: [📥 Download PDF Report]({storage_url})"

        except Exception as e:
            return f"Error generating PDF report: {str(e)}"

    return generate_pdf_report