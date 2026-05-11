import os
import uuid
import boto3
import threading
import pandas as pd
from langchain_core.tools import tool

# Import your DB setup
from app.db.models import File
from app.db.database import SessionLocal

def get_excel_tool(user_id, db):
    
    @tool
    def generate_excel_dashboard(chart_title: str, chart_type: str, data: list) -> str:
        """
        Use this tool ONLY when the user explicitly asks for an Excel dashboard, Excel download, or .xlsx file.
        Args:
            chart_title (str): The title of the chart.
            chart_type (str): The type of chart ('column', 'bar', 'line', or 'pie').
            data (list): A list of dictionaries containing the data. Example: [{"Country": "USA", "Sales": 100}]
        """
        try:
            unique_id = str(uuid.uuid4())
            filename = f"Dashboard_Excel_{unique_id}.xlsx" 
            
            REPORTS_DIR = os.path.join(os.getcwd(), "reports")
            os.makedirs(REPORTS_DIR, exist_ok=True)
            local_excel_path = os.path.join(REPORTS_DIR, filename)
            
            if not data or not isinstance(data, list):
                return "Error: Data must be a non-empty list."
            
            # --- 1. USE PANDAS TO GENERATE THE EXCEL FILE PERFECTLY ---
            # Pandas automatically handles headers, rows, and data types without crashing!
            df_report = pd.DataFrame(data)
            
            with pd.ExcelWriter(local_excel_path, engine='xlsxwriter') as writer:
                df_report.to_excel(writer, sheet_name='Data', index=False)
                
                # Get the underlying xlsxwriter objects to add the chart
                workbook = writer.book
                chart_sheet = workbook.add_worksheet('Dashboard')
                
                valid_chart_types = {'column', 'bar', 'line', 'pie'}
                selected_type = chart_type.lower() if chart_type.lower() in valid_chart_types else 'column'
                
                chart = workbook.add_chart({'type': selected_type})
                
                # If we have at least 2 columns, draw the chart using bulletproof A1 notation
                if len(df_report.columns) >= 2:
                    max_row = len(df_report)
                    chart.add_series({
                        'name':       '=Data!$B$1',
                        'categories': f'=Data!$A$2:$A${max_row + 1}',
                        'values':     f'=Data!$B$2:$B${max_row + 1}',
                    })
                    
                    if selected_type in ['column', 'bar', 'line']:
                        chart.set_x_axis({'name': df_report.columns})
                        chart.set_y_axis({'name': df_report.columns[1]})
                
                chart.set_title({'name': chart_title})
                chart.set_legend({'position': 'bottom'})
                chart_sheet.insert_chart('B2', chart, {'x_scale': 1.5, 'y_scale': 1.5})
            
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
            s3_client.upload_file(local_excel_path, DO_SPACES_BUCKET, object_key, ExtraArgs={'ACL': 'public-read'})
            storage_url = f"{DO_SPACES_ENDPOINT.replace('https://', f'https://{DO_SPACES_BUCKET}.')}/{object_key}"

            # --- 3. SAVE TO POSTGRESQL ---
            new_report = File(
                user_id=user_id,
                original_name=filename,
                storage_url=storage_url,
                is_generated=True 
            )
            db.add(new_report)
            db.commit()
            db.refresh(new_report)
            report_id = new_report.id

            os.remove(local_excel_path)

            # --- 4. THE 10-MINUTE TIMER ---
            def self_destruct():
                try:
                    print(f"⏰ Initiating 10-min self-destruct for {filename}...")
                    s3_client.delete_object(Bucket=DO_SPACES_BUCKET, Key=object_key)
                    
                    cleanup_db = SessionLocal()
                    record = cleanup_db.query(File).filter(File.id == report_id).first()
                    if record:
                        cleanup_db.delete(record)
                        cleanup_db.commit()
                        print(f"✅ SUCCESS: {filename} securely erased from existence.")
                    cleanup_db.close()
                except Exception as e:
                    print(f"❌ Self-destruct failed for {filename}: {e}")

            threading.Timer(600.0, self_destruct).start()

            return f"SUCCESS: Excel dashboard generated. Instruct the user to download it using EXACTLY this markdown link: [📊 Download Excel Dashboard]({storage_url})"
            
        except Exception as e:
            return f"Error generating Excel dashboard: {str(e)}"

    return generate_excel_dashboard