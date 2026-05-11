import json
from langchain_core.tools import tool

@tool
def dashboard_tool(chart_type: str, data: list) -> str:
    """
    Use this tool ONLY when the user asks to see a chart, graph, or interactive dashboard.
    
    Args:
        chart_type (str): The type of chart requested (must be 'bar', 'line', or 'pie').
        data (list): The aggregated data to display. Must be a list of dictionaries where 
                     each dictionary has a 'name' (string) and 'value' (number).
                     Example: [{"name": "Q1", "value": 500}, {"name": "Q2", "value": 750}]
                     
    Returns:
        str: A JSON string formatted specifically for the frontend Recharts component.
    """
    try:
        # Validate that the chart type is supported by our frontend
        valid_charts = ["bar", "line", "pie"]
        if chart_type.lower() not in valid_charts:
            chart_type = "bar" # Default to bar chart if the agent guesses a weird chart type

        # Ensure data is a list
        if not isinstance(data, list):
            return "Error: The data argument must be a list of dictionaries."
            
        # Construct the exact JSON structure the Next.js frontend expects
        dashboard_json = {
            "chartType": chart_type.lower(),
            "data": data
        }
        
        # Return the JSON as a string. The prompt rules instruct the agent to output this directly.
        return json.dumps(dashboard_json)

    except Exception as e:
        return f"Error formatting dashboard data: {str(e)}"