import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';

@Component({
  selector: 'app-data-preview',
  templateUrl: './data-preview.component.html',
  styleUrls: ['./data-preview.component.scss']
})
export class DataPreviewComponent implements OnChanges {
  @Input() data: any[] = [];
  @Input() loading: boolean = false;
  
  displayedColumns: string[] = [];
  dataSource: any[] = [];
  
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] && this.data && this.data.length > 0) {
      this.processData();
    }
  }
  
  private processData(): void {
    // Extract column names from the first data item
    this.displayedColumns = Object.keys(this.data[0]);
    
    // Limit to first 100 rows for preview
    this.dataSource = this.data.slice(0, 100);
  }
}